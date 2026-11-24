# NetDetect Stage 3.3 Configuration Parsers & Privacy Specification
## Client-Side Router Configuration Parsers, Web Worker Isolation, and Privacy Protections

**Version:** 1.0.0  
**Phase/Stage:** Phase 3, Stage 3.3, Checkpoint 2  
**Status:** Approved Security Architecture  

---

## 1. Supported File Formats

NetDetect provides bounded, client-side tokenizers for three standard networking configuration export formats:
1. **OpenWrt UCI Export (`openwrt-uci`):** Standard `uci export` text dumps containing network, wireless, and SQM subsystem configurations.
2. **Generic DHCP Leases CSV (`dhcp-csv`):** RFC 4180-compliant comma/semicolon/tab-delimited tables extracted from routers, gateways, and switches.
3. **Generic DHCP Leases JSON (`dhcp-json`):** Standard JSON arrays or objects containing lease records from platforms such as pfSense, Kea, or dnsmasq.

---

## 2. Supported OpenWrt UCI Syntax

The parser (`src/features/equipment/parsers/uciParser.ts`) implements a finite-state, line-based tokenizer:
- **Comments & Whitespace:** Safely ignores lines starting with `#`, `;`, or `//` and skips whitespace.
- **Package Directives:** Acknowledges `package network`, `package wireless`, `package sqm`, and `package dhcp`.
- **Sections:** Parses named and anonymous section declarations: `config <type> ['<name>']`.
- **Options & Lists:** Parses key-value pairs: `option <key> '<value>'` and `list <key> '<value>'`.
- **Quoted Strings & Escapes:** Strips enclosing single or double quotes, correctly handling escaped quotation marks.
- **Inert Shell Handling:** Malicious shell-like command strings (e.g. `$(rm -rf /)` or `` `reboot` ``) are treated strictly as inert string literals. No command execution or evaluation ever occurs.

---

## 3. Supported CSV Field Variations

The CSV parser (`src/features/equipment/parsers/dhcpCsvParser.ts`) implements delimiter autodetection (comma `,`, semicolon `;`, tab `\t`) and normalizes varied header columns:
- **IP Address:** `ip`, `ip_address`, `ipaddress`, `address`, `client_ip`, `ipv4`, `ipv6`.
- **MAC Address:** `mac`, `mac_address`, `macaddress`, `hardware_address`, `hw_address`, `ethernet`.
- **Hostname:** `hostname`, `host_name`, `name`, `client_name`, `device_name`.
- **Expiry:** `expires`, `expiry`, `expiration`, `lease_time`, `lease_end`, `end`.
- **RFC 4180 Compliance:** Correctly handles quoted fields containing commas (e.g., `"Doe, Jane's iPad"`), escaped quotes (`""`), and CRLF/LF line endings.

---

## 4. Supported JSON Structures

The JSON parser (`src/features/equipment/parsers/dhcpJsonParser.ts`) safely extracts leases from:
1. **Top-Level Arrays:** `[ { "ip": "192.168.1.10", "mac": "..." }, ... ]`
2. **Object Wrapper Arrays:** `{ "leases": [ ... ] }`, `{ "data": [ ... ] }`, or `{ "dhcp_leases": [ ... ] }`.
3. **Key-Value Lease Maps:** `{ "client_1": { "ip": "...", "mac": "..." } }`.

---

## 5. Web Worker Architecture & Data Flow

Configuration parsing executes in an isolated Web Worker (`routerConfigParser.worker.ts`) to prevent heavy text processing from interrupting React UI thread responsiveness:

```
User Selects File (Drag & Drop / Input)
            │
            ▼
[Main Thread Validation] ──(> 256 KB)──► Emit FILE_SIZE_LIMIT_EXCEEDED & Stop
            │ (Pass)
            ▼ postMessage({ type: 'PARSE', requestId, content, format })
[Dedicated Web Worker]
            ├─► 1. Format Detection (JSON vs UCI vs CSV)
            ├─► 2. Bounded Tokenization
            ├─► 3. Immediate Credential Discard (zero memory retention)
            ├─► 4. MAC Address Masking (AA:BB:CC:XX:XX:XX)
            ├─► 5. IP Syntax Validation (IPv4 / IPv6)
            └─► 6. Hostname Sanitization
            │
            ▼ postMessage({ type: 'PARSE_SUCCESS', requestId, result })
[ConfigParserService] ──► Cleanup Worker & Emit Sanitized Result to UI
```

---

## 6. Resource Limits & Bounded Execution

To prevent denial-of-service or browser thread exhaustion from maliciously crafted files, strict constants are enforced:

| Constant | Limit | Purpose |
|---|---|---|
| `MAX_FILE_SIZE_BYTES` | 256 KB (262,144 bytes) | Hard input ceiling enforced before Worker dispatch and inside Worker. |
| `MAX_LEASE_RECORDS` | 250 records | Maximum DHCP leases extracted; surplus rows are safely truncated. |
| `MAX_FIELD_LENGTH` | 128 characters | Cap on individual hostname or SSID strings to prevent memory inflation. |
| `MAX_TOTAL_LINES` | 5,000 lines | Maximum line processing cap for text files. |
| `PARSER_TIMEOUT_MS` | 8,000 ms | Worker execution timeout; Worker is terminated if processing stalls. |

---

## 7. Credential & Sensitive Data Redaction Strategy

Sensitive authentication tokens and keys are scrubbed **immediately** during tokenization inside the Web Worker.

### Redacted Key Patterns:
Any option or list containing `key`, `password`, `secret`, `psk`, `passphrase`, `auth`, `token`, `pin`, `hash`, `private`, `cert`, `cookie`, or `credential` is intercepted:
1. The value is immediately discarded without being assigned to memory structures.
2. A counter `redactedSecretsCount` is incremented.
3. A user-safe warning `CREDENTIALS_REDACTED` is generated.
4. **Never** are original secret strings returned in output objects, warnings, error messages, or logs.

---

## 8. MAC Address Masking Strategy

- **Format:** All valid MAC addresses are sanitized to:
  `AA:BB:CC:XX:XX:XX`
- **OUI Preservation:** The first 3 octets (Organizationally Unique Identifier) are preserved in `macVendorOUI` for optional offline vendor category estimation.
- **Privacy Guarantee:** The unique host identifier (last 3 octets) is permanently obscured before leaving the Worker.
- **Malformed MACs:** If an address does not conform to 6 hexadecimal octets, it is represented as `'XX:XX:XX:XX:XX:XX'` with `valid: false`.

---

## 9. Hostname Uncertainty & Privacy

- Hostnames frequently encode personal user identities (e.g. `"John-Smiths-iPhone"`).
- Hostnames are sanitized to printable ASCII and truncated to 64 characters.
- Every lease record carries an explicit boolean: `hostnameIsUncertain: true`.
- **Rule:** A hostname is never treated as confirmed manufacturer or model evidence.

---

## 10. IP Address Validation

- Validated via strict regular expressions for standard dotted-decimal IPv4 (rejecting octal leading zeroes) and RFC 4291 IPv6 syntax.
- **Zero Active Probing:** Parsed IP addresses are strictly informational. NetDetect never initiates network requests, pings, or port probes to parsed addresses.

---

## 11. Worker Cancellation & Lifecycle

- `ConfigParserService.cancel()` dispatches a `'CANCEL'` message to the Worker and immediately calls `worker.terminate()`.
- A fresh Worker is created for subsequent parsing jobs.
- Workers are terminated automatically upon job completion or timeout, preventing idle background thread consumption.

---

## 12. Error & Warning Codes

| Code | Meaning |
|---|---|
| `FILE_SIZE_LIMIT_EXCEEDED` | File exceeded the 256 KB safety limit. |
| `UNSUPPORTED_FORMAT` | Content could not be parsed as UCI, CSV, or JSON. |
| `UNSUPPORTED_SYNTAX` | Syntax error encountered in configuration directives. |
| `MALFORMED_RECORD` | Empty file or corrupt syntax. |
| `INVALID_IP_ADDRESS` | One or more rows contained an invalid IP address. |
| `INVALID_MAC_ADDRESS` | One or more rows contained a malformed MAC address. |
| `TRUNCATED_INPUT` | Input exceeded 5,000 lines; remaining content skipped. |
| `CREDENTIALS_REDACTED` | Passwords, pre-shared keys, or secrets were redacted. |
| `RECORD_LIMIT_REACHED` | Leases exceeded 250 records; surplus was capped. |

---

## 13. Offline Operation & Zero Network Activity Guarantee

- All tokenizers, sanitizers, and schemas execute entirely client-side.
- Zero network requests (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`) exist in the parser modules.
- Parsing works completely offline in airplane mode.

---

## 14. Testing & Verification Procedure

Execute the automated test suite:
```bash
# Run parser test suite directly
node --test src/features/equipment/__tests__/routerConfigParser.test.ts

# Run full project test suite
npm test
```
Automated tests verify:
- Complete secret redaction across UCI, CSV, and JSON inputs.
- Accurate MAC masking to `AA:BB:CC:XX:XX:XX`.
- Correct handling of malformed and oversized files.
- Absence of unmasked credentials or raw file text in output and error structures.

