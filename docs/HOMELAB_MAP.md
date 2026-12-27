# NetDetect HomeLab Map Studio

> **Status:** Implemented (Phase 3.1 — Client-Side, Privacy-First)  
> **Location:** Integrated inside **Network Inventory & Topology Mapper** (`HomeLab Map Studio` mode, `?view=homelab` / `#homelab-studio`)

HomeLab Map Studio extends NetDetect's existing Network Inventory and Topology Mapper with an interactive visual workspace for designing, organizing, saving, importing, and exporting homelab infrastructure maps locally in the browser.

---

## 1. Architecture & Shared Engine

HomeLab Map Studio reuses NetDetect's core topology engine (`src/features/topology/`) rather than introducing a duplicate graph model:

- **Device Identity:** Every node uses `InventoryDevice` with RFC 4122 v4 UUIDs (`generateStableUuid()`), validated via `createInventoryDevice()` and `validateInventoryDevice()`.
- **Connection Validation & Cycles:** Every connection uses `TopologyLink`, validated via `createTopologyLink()` and `validateLink()` (rejects self-loops and duplicate identical relationships while preserving legitimate graph cycles via `detectGraphCycles()`).
- **Groups:** `MapGroup` regions organize nodes visually on the canvas without altering device UUIDs.

---

## 2. Supported Node Categories

- **Network Infrastructure:** `gateway`, `modem`, `router`, `firewall`, `switch`, `access-point`, `vlan`, `subnet`
- **Computing Infrastructure:** `server`, `hypervisor`, `vm`, `k8s-node`, `mini-pc`, `raspberry-pi`, `computer`, `laptop`
- **Containers & Applications:** `docker-host`, `docker-container`, `container-stack`, `reverse-proxy`, `web-server`, `database`, `monitoring`, `dns-service`, `auth-service`, `app`
- **Storage:** `nas`, `san`, `storage-pool`, `backup-system`, `network-share`
- **End Devices & Smart Home:** `workstation`, `mobile`, `tablet`, `printer`, `smart-tv`, `smart-home-hub`, `iot-smart-home`
- **Custom:** `custom`, `other` (with optional IP, hostname, model, `http:`/`https:` management URL, network/VLAN assignment, description, notes, and user-maintained manual status)

---

## 3. Connection Types

Physical and logical relationships are visually distinguished (solid vs. dashed/dotted strokes):

- **Physical:** Ethernet, Fiber Optic, Wi-Fi Link
- **Logical:** VLAN Membership, Logical Network / Subnet, Virtualization, Container Hosting, Application Dependency, Storage Connection, Custom Relationship

Manually created connections represent user-documented topology, **not** independently verified live network telemetry.

---

## 4. Starter Templates & Blank Canvas

HomeLab Map Studio includes a blank canvas plus six **illustrative sample layouts**:

- Basic Home Network
- Advanced HomeLab
- Docker HomeLab
- Virtualization HomeLab
- NAS & Storage HomeLab
- Smart Home Network

Templates are explicitly labeled as **Sample Layouts** and never imply that template devices exist on the user's actual network.

---

## 5. Persistence, Import/Export & Privacy

- **Opt-In Local Persistence:** Disabled by default (`isPersistenceEnabled() === false`). When enabled by the user, `devices`, `links`, and `groups` (`netdetect_homelab_groups`) are stored only in browser `localStorage`. `Clear Map` and disabling persistence purge stored data.
- **JSON Export & Import:** Exports versioned `netdetect-homelab-map` JSON (`schemaVersion: 1`). Imports enforce a **256 KB** file cap, **500-device** cap, full schema/link/group validation, credential-field rejection, and a **preview confirmation step** before replacing the current map. Failed imports never partially overwrite the existing map.
- **No Discovery / No Credentials:** NetDetect performs zero LAN scanning, port scanning, credential collection, or automatic URL fetching.

---

## 6. Known Limitations

- Undo/redo history is kept in session memory (up to 25 snapshots) and resets on page reload.
- Mobile viewports (`< 768px`) default to a structured card/group view (`HomeLabMobileView`) with an optional toggle to the interactive SVG canvas.
- Manual status labels (`Operational`, `Maintenance`, `Offline`, `Planned`, `Unknown`) are user-maintained and do not reflect live ping/CPU/RAM/storage telemetry.
