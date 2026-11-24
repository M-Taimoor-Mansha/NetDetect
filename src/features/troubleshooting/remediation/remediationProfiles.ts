/**
 * NetDetect Phase 3, Stage 3.2, Checkpoint 5
 * Profile Remediation Guidance Definitions
 *
 * Defines strictly safe, reversible, prioritized remediation steps for each
 * of the 12 diagnostic profiles.
 *
 * Safety constraints:
 * - No credential or router password requests.
 * - No firewall disabling advice.
 * - No aggressive port scanning or unapproved network modifications.
 * - Explicitly differentiates user-executable steps from actions requiring ISP/manufacturer intervention.
 * - Reversible actions prioritized before hardware replacements.
 */

import type { TroubleshootingProfileId } from '../types/troubleshooting.ts';

export interface RemediationStep {
  id: string;
  what: string;
  why: string;
  how: string;
  checkAfter?: string;
  requiresIsp?: boolean;
  requiresManufacturer?: boolean;
}

export interface ProfileRemediation {
  profileId: TroubleshootingProfileId;
  title: string;
  summary: string;
  disclaimer?: string;
  steps: RemediationStep[];
}

export const REMEDIATION_PROFILES: Record<TroubleshootingProfileId, ProfileRemediation> = {
  'elevated-base-latency': {
    profileId: 'elevated-base-latency',
    title: 'Elevated Baseline Latency',
    summary: 'Your physical round-trip time is higher than expected even when the connection is idle.',
    disclaimer: 'Geographic distance to servers and physical transmission media (DSL, fixed wireless, satellite) naturally increase baseline latency.',
    steps: [
      {
        id: 'latency-step-1',
        what: 'Test using a direct Ethernet cable rather than Wi-Fi',
        why: 'Wireless transmission adds contention and physical RF processing delays (typically 2–15 ms).',
        how: 'Connect your computer directly to a router LAN port with a Cat 5e or Cat 6 Ethernet cable and re-test.',
        checkAfter: 'Compare baseline RTT on Ethernet vs Wi-Fi in NetDetect.',
      },
      {
        id: 'latency-step-2',
        what: 'Close bandwidth-heavy background applications',
        why: 'Cloud syncing (OneDrive, iCloud, Google Drive) and torrent clients create silent queue pressure.',
        how: 'Check Task Manager (Windows) or Activity Monitor (macOS) for background network activity and temporarily pause sync clients.',
        checkAfter: 'Re-run baseline latency test.',
      },
      {
        id: 'latency-step-3',
        what: 'Test at different hours of the day',
        why: 'Neighborhood node congestion during peak evening hours (7–11 PM) causes ISP-side queuing.',
        how: 'Run tests during off-peak morning hours and compare RTT numbers to confirm if ISP node congestion is the cause.',
      },
      {
        id: 'latency-step-4',
        what: 'Contact your ISP if wired baseline RTT consistently exceeds 100 ms',
        why: 'Routing inefficiencies, sub-optimal peering, or physical line degradation on copper/fiber plant can only be resolved by your provider.',
        how: 'Report your consistent baseline ping values to ISP support and request a line quality or routing audit.',
        requiresIsp: true,
      },
    ],
  },

  'elevated-datachannel-jitter': {
    profileId: 'elevated-datachannel-jitter',
    title: 'Elevated DataChannel Jitter',
    summary: 'The interarrival delay variation between WebRTC data messages varies significantly over time.',
    disclaimer: 'Browser background tab throttling or aggressive operating system power-saving can artificially distort jitter measurements.',
    steps: [
      {
        id: 'jitter-step-1',
        what: 'Keep the browser tab focused during diagnostic tests',
        why: 'Chromium and WebKit throttle timers and network thread execution when tabs are backgrounded or minimized.',
        how: 'Ensure the NetDetect tab remains in the foreground during all measurement runs.',
      },
      {
        id: 'jitter-step-2',
        what: 'Reduce concurrent local network usage',
        why: 'Other devices streaming high-bitrate 4K video or downloading updates cause micro-bursts of packet queuing.',
        how: 'Temporarily pause high-bandwidth downloads on game consoles, smart TVs, or peer devices on your local network.',
      },
      {
        id: 'jitter-step-3',
        what: 'Connect via 5 GHz or 6 GHz Wi-Fi instead of 2.4 GHz',
        why: 'The 2.4 GHz band suffers severe co-channel interference from neighboring networks, Bluetooth devices, and microwaves.',
        how: 'Select your router 5 GHz SSID in network settings or move closer to eliminate retransmissions.',
        checkAfter: 'Re-run the WebRTC jitter test to observe RFC 3550 variation reduction.',
      },
      {
        id: 'jitter-step-4',
        what: 'Power cycle your local gateway / router',
        why: 'Memory fragmentation or buffer exhaustion in consumer router network stacks causes inconsistent packet dispatching.',
        how: 'Unplug your router power cord, wait 30 seconds, and plug it back in. Allow 2–3 minutes for synchronization before testing.',
      },
    ],
  },

  'datachannel-message-loss': {
    profileId: 'datachannel-message-loss',
    title: 'Application Message Sequence Loss',
    summary: 'WebRTC DataChannel messages were observed missing from expected delivery sequences.',
    disclaimer: 'This represents browser application-level sequence loss, not raw IP packet loss. Transport protocol settings affect loss reporting.',
    steps: [
      {
        id: 'loss-step-1',
        what: 'Check physical Wi-Fi signal strength and link quality',
        why: 'Weak RF signal causes frame corruption and layer-2 frame retransmissions that eventually drop application packets.',
        how: 'Move within clear line of sight of your wireless router or access point.',
        checkAfter: 'Verify sequence loss drops toward 0.0% in NetDetect.',
      },
      {
        id: 'loss-step-2',
        what: 'Inspect Ethernet cabling if using a wired connection',
        why: 'Damaged RJ-45 clips, bent pins, or degraded Cat 5 cables cause CRC errors and dropped frames at the physical layer.',
        how: 'Replace the Ethernet patch cord with a known good Cat 5e or Cat 6 cable.',
      },
      {
        id: 'loss-step-3',
        what: 'Disable third-party VPNs or local network filtering software',
        why: 'Custom VPN tunnels, local firewall software, or antivirus web-shields can inspect and drop UDP packets.',
        how: 'Temporarily pause VPN or third-party web filtering and re-test to see if message loss ceases.',
      },
      {
        id: 'loss-step-4',
        what: 'Escalate to ISP if sequence loss persists on direct Ethernet',
        why: 'Upstream optical or copper degradation, faulty splitters, or ISP interface congestion can drop transit packets.',
        how: 'Document persistent loss percentages across multiple test sessions and provide timestamps to your internet provider.',
        requiresIsp: true,
      },
    ],
  },

  'downlink-bufferbloat': {
    profileId: 'downlink-bufferbloat',
    title: 'Downlink Bufferbloat',
    summary: 'Latency increases drastically when your internet connection is downloading at or near capacity.',
    disclaimer: 'Bufferbloat happens inside network equipment queues (modems and routers). High download speed does not prevent bufferbloat.',
    steps: [
      {
        id: 'down-bb-step-1',
        what: 'Avoid large file downloads during latency-sensitive tasks',
        why: 'Unmanaged download streams monopolize hardware packet buffers, causing gaming lag spikes and video call freezes.',
        how: 'Schedule game downloads, OS updates, and file backups for off-hours when real-time communication is not required.',
      },
      {
        id: 'down-bb-step-2',
        what: 'Investigate Smart Queue Management (SQM) on your router',
        why: 'Algorithms like CAKE and FQ-CoDel actively manage packet queues, keeping latency low even under 100% saturation.',
        how: 'Log in to your router admin panel and check if SQM or Adaptive QoS is available. If supported, enable it with bandwidth limits set slightly below measured maximums.',
        requiresManufacturer: true,
      },
      {
        id: 'down-bb-step-3',
        what: 'Check whether your modem has a Puma 6 / 7 chipset defect',
        why: 'Certain cable modems suffer from hardware-level queue defects that introduce uncorrectable latency spikes under download load.',
        how: 'Look up your modem model number online to verify it does not contain a known hardware buffering defect.',
      },
      {
        id: 'down-bb-step-4',
        what: 'Contact ISP regarding upstream provisioning or modem firmware',
        why: 'ISP-managed cable modems require provider firmware updates or DOCSIS Active Queue Management (AQM) configuration.',
        how: 'Inquire whether your ISP supports DOCSIS 3.1 Low Latency DOCSIS (LLD) or offers an updated gateway model.',
        requiresIsp: true,
      },
    ],
  },

  'uplink-bufferbloat': {
    profileId: 'uplink-bufferbloat',
    title: 'Uplink Bufferbloat',
    summary: 'Round-trip time spikes drastically when data is being uploaded from your local network.',
    disclaimer: 'Asymmetric connections (e.g., cable internet with 10–35 Mbps upload) are particularly vulnerable to uplink saturation.',
    steps: [
      {
        id: 'up-bb-step-1',
        what: 'Throttle or schedule cloud backup and photo sync services',
        why: 'Cloud upload services (Google Drive, iCloud, Dropbox, OneDrive) aggressively saturate upstream bandwidth in bursts.',
        how: 'Open sync application preferences and enable upload rate limits or set uploads to run overnight.',
      },
      {
        id: 'up-bb-step-2',
        what: 'Cap upstream video conferencing bitrates when necessary',
        why: 'Broadcasting high-definition video during conference calls can fill small upload queues on limited connections.',
        how: 'Lower camera resolution in conferencing settings (e.g. 720p instead of 1080p) to conserve upstream headroom.',
      },
      {
        id: 'up-bb-step-3',
        what: 'Configure router Upload SQM or bandwidth shaping',
        why: 'Constraining outbound traffic to 90–95% of your measured upload line speed prevents the modem upload buffer from filling.',
        how: 'Enable Smart Queue Management or upload traffic shaping in router settings targeting your upload tier.',
        requiresManufacturer: true,
      },
      {
        id: 'up-bb-step-4',
        what: 'Consider upgrading your upload tier with your ISP',
        why: 'Upstream bandwidth under 10 Mbps is easily overwhelmed by modern cloud sync and multi-user households.',
        how: 'Review provider plan options for symmetrical fiber or higher upload tier offerings.',
        requiresIsp: true,
      },
    ],
  },

  'potential-100mbps-link-bottleneck': {
    profileId: 'potential-100mbps-link-bottleneck',
    title: 'Potential 100 Mbps Link Bottleneck',
    summary: 'Throughput plateaus just below 100 Mbps (typically 90–94 Mbps) on a connection expected to be faster.',
    disclaimer: 'Fast Ethernet (100BASE-TX) has a theoretical payload limit of ~94.9 Mbps due to protocol overhead.',
    steps: [
      {
        id: 'bottleneck-step-1',
        what: 'Inspect Ethernet cable category and integrity',
        why: 'Damaged 8-pin Ethernet cables or old Cat 5 (4-pin) cables automatically negotiate down to 100 Mbps instead of Gigabit.',
        how: 'Inspect cable jacket markings for "Cat 5e", "Cat 6", or "Cat 6a". Replace any unrated or visibly damaged cables.',
        checkAfter: 'Re-test throughput in NetDetect to see if speeds exceed 100 Mbps.',
      },
      {
        id: 'bottleneck-step-2',
        what: 'Verify negotiated link speed in operating system settings',
        why: 'NIC driver power-saving features or misconfigurations can force a 100 Mbps duplex limit.',
        how: 'In Windows: Settings > Network & Internet > Ethernet > Properties (look for "Link speed: 1000/1000 Mbps"). In macOS: System Settings > Network > Details > Hardware.',
      },
      {
        id: 'bottleneck-step-3',
        what: 'Verify all intermediate switches and hubs are Gigabit rated',
        why: 'Older 10/100 desktop switches or powerline adapters cap all downstream devices to 100 Mbps maximum.',
        how: 'Check model numbers on intermediate networking devices to verify they support 10/100/1000 Mbps Gigabit speeds.',
      },
      {
        id: 'bottleneck-step-4',
        what: 'Check router LAN port specifications',
        why: 'Some budget routers and ISP-supplied modems have 100 Mbps Fast Ethernet ports instead of Gigabit ports.',
        how: 'Consult router documentation or connect to a designated Gigabit LAN port (often colored or marked "GE / 1000M").',
        requiresManufacturer: true,
      },
    ],
  },

  'asymmetric-upload-constraint': {
    profileId: 'asymmetric-upload-constraint',
    title: 'Asymmetric Upload Constraint',
    summary: 'Your upload throughput is significantly lower than your download speed (less than 10% ratio).',
    disclaimer: 'This is standard architectural design for DOCSIS cable, VDSL, and 4G/5G connections; it does not indicate a hardware defect.',
    steps: [
      {
        id: 'asym-step-1',
        what: 'Confirm your subscribed plan specifications',
        why: 'Most residential cable internet plans intentionally configure asymmetric ratios (e.g. 300 Mbps down / 10 Mbps up).',
        how: 'Check your latest billing statement or customer portal to verify your tier matches measured results.',
      },
      {
        id: 'asym-step-2',
        what: 'Manage simultaneous outbound traffic',
        why: 'Severe upload constraints mean a single upload can consume 100% of bandwidth and choke incoming ACK packets.',
        how: 'Avoid streaming upstream or uploading large files while attending video calls or online gaming.',
      },
      {
        id: 'asym-step-3',
        what: 'Inquire with your ISP about symmetrical fiber plans',
        why: 'Fiber-to-the-Home (FTTH) architectures provide equal download and upload speeds (e.g. 500/500 Mbps).',
        how: 'Check whether fiber service is available at your address or if an add-on upload speed boost is offered.',
        requiresIsp: true,
      },
    ],
  },

  'dns-initiation-delay': {
    profileId: 'dns-initiation-delay',
    title: 'DNS Initiation Delay',
    summary: 'The initial domain name lookup took noticeably longer than your round-trip network transit time.',
    disclaimer: 'Browser DNS metrics represent only the initial domain resolution; subsequent requests are cached locally.',
    steps: [
      {
        id: 'dns-step-1',
        what: 'Note that subsequent page requests are already cached',
        why: 'Operating systems and browsers cache DNS records in memory for the duration of their Time-To-Live (TTL).',
        how: 'No action is needed if page interactions feel responsive after the first page load.',
      },
      {
        id: 'dns-step-2',
        what: 'Test configuring reputable public DNS resolvers',
        why: 'Some ISP default DNS servers have slow lookup caches or overload during peak hours.',
        how: 'Configure DNS resolver addresses on your router or device (e.g. Cloudflare 1.1.1.1, Google 8.8.8.8, or Quad9 9.9.9.9). Note: DNS changes do not increase raw download speeds.',
      },
      {
        id: 'dns-step-3',
        what: 'Flush local DNS resolver cache',
        why: 'Stale entries or corrupted resolver caches can cause transient lookup retries.',
        how: 'In Windows: run "ipconfig /flushdns" in PowerShell. In macOS: run "sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder" in Terminal.',
      },
    ],
  },

  'intermittent-transport-drops': {
    profileId: 'intermittent-transport-drops',
    title: 'Intermittent Transport Drops',
    summary: 'Repetitive message drops or transport interruptions were observed across data channels.',
    disclaimer: 'Browser-based measurements cannot distinguish between local Wi-Fi drops, router reboots, and ISP upstream link flaps.',
    steps: [
      {
        id: 'drop-step-1',
        what: 'Monitor router physical indicator lights during drop events',
        why: 'If the router WAN/Internet LED changes color or blinks off, the interruption is upstream from your home.',
        how: 'Observe your modem/router LEDs the next time a drop occurs to isolate local hardware from line disconnects.',
      },
      {
        id: 'drop-step-2',
        what: 'Test on a wired Ethernet connection to eliminate Wi-Fi drops',
        why: 'Local RF interference (radar DFS channels, smart home hubs, physical obstruction) causes momentary Wi-Fi disconnects.',
        how: 'Use an Ethernet cable for high-reliability sessions and compare stability.',
        checkAfter: 'Observe if transport drops discontinue while wired.',
      },
      {
        id: 'drop-step-3',
        what: 'Check for loose coaxial, optical, or phone line connections',
        why: 'Physical line corrosion or loose F-connectors cause micro-reflections and intermittent signal dropouts.',
        how: 'Ensure all coax or fiber patch cables into your modem are finger-tight and undamaged.',
      },
      {
        id: 'drop-step-4',
        what: 'Contact your ISP to review line flap history and modem signal levels',
        why: 'Upstream SNR (signal-to-noise ratio) degradation and power level fluctuations require technician equipment to repair.',
        how: 'Ask ISP support to inspect your modem logs for T3/T4 timeouts or intermittent optical power drops.',
        requiresIsp: true,
      },
    ],
  },

  'potential-local-wireless-degradation': {
    profileId: 'potential-local-wireless-degradation',
    title: 'Potential Local Wireless Degradation',
    summary: 'Measurements indicate elevated latency and jitter consistent with local Wi-Fi interference or low signal strength.',
    disclaimer: 'Wi-Fi signals degrade through walls, metal appliances, and crowded radio spectrum.',
    steps: [
      {
        id: 'wifi-step-1',
        what: 'Move closer to your wireless router or access point',
        why: 'RF signal strength follows the inverse-square law; distance and physical barriers attenuate signal rapidly.',
        how: 'Test in the same room with clear line of sight to establish your best-case wireless baseline.',
        checkAfter: 'Compare jitter and latency in NetDetect.',
      },
      {
        id: 'wifi-step-2',
        what: 'Switch to the 5 GHz or 6 GHz Wi-Fi frequency band',
        why: '5 GHz and 6 GHz bands provide significantly more channel capacity and avoid 2.4 GHz household interference.',
        how: 'Connect to your router -5G SSID if separate, or verify device band in Wi-Fi properties.',
      },
      {
        id: 'wifi-step-3',
        what: 'Reposition your router away from obstacles and electronics',
        why: 'Metal surfaces, mirrors, concrete walls, and large appliances absorb and reflect radio waves.',
        how: 'Place the router elevated on a shelf or desk in a central, open location rather than inside a cabinet or on the floor.',
      },
      {
        id: 'wifi-step-4',
        what: 'Adjust Wi-Fi channel selection to avoid neighbor overlap',
        why: 'Operating on the same channel as neighboring networks forces your devices to wait for airtime clear channel assessment.',
        how: 'Use your router settings or app to select an uncongested channel (1, 6, or 11 for 2.4 GHz; non-DFS 36–48 for 5 GHz).',
        requiresManufacturer: true,
      },
    ],
  },

  'realtime-gaming-constraints': {
    profileId: 'realtime-gaming-constraints',
    title: 'Real-Time Gaming Constraints',
    summary: 'A combination of baseline latency, jitter, or bufferbloat impairs competitive real-time online gaming.',
    disclaimer: 'Netcode varies by game title; tick rates and server proximity also directly dictate match performance.',
    steps: [
      {
        id: 'gaming-step-1',
        what: 'Always play on a wired Ethernet connection',
        why: 'Wired connections eliminate Wi-Fi airtime contention, interference, and variable packet arrival delays.',
        how: 'Connect your gaming PC or console directly to your router using a Cat 5e/Cat 6 Ethernet cable.',
        checkAfter: 'Notice immediate reduction in in-game packet burst indicators.',
      },
      {
        id: 'gaming-step-2',
        what: 'Select game servers geographically closest to your physical location',
        why: 'Speed-of-light propagation delays in optical fiber add approximately 1 ms of latency per 100 km of distance.',
        how: 'Manually choose your local geographic server region in game settings rather than using automatic matchmaking.',
      },
      {
        id: 'gaming-step-3',
        what: 'Enable router SQM or prioritize gaming device traffic',
        why: 'Background downloads from other household devices induce bufferbloat that spikes in-game ping.',
        how: 'Configure router Smart Queue Management (SQM) or set high QoS priority for your gaming device IP.',
        requiresManufacturer: true,
      },
      {
        id: 'gaming-step-4',
        what: 'Close background torrents, game launchers, and streaming apps',
        why: 'Simultaneous upload/download activity on your own PC induces buffer queue pressure.',
        how: 'Close Steam/Epic updates, Discord video streams, and cloud backups while playing competitive matches.',
      },
    ],
  },

  'realtime-video-collaboration-constraints': {
    profileId: 'realtime-video-collaboration-constraints',
    title: 'Video Collaboration Constraints',
    summary: 'High jitter, message sequence loss, or constrained upload throughput degrades video conferencing quality.',
    disclaimer: 'Video collaboration platforms (Zoom, Teams, Meet) dynamically adapt video resolution to connection conditions.',
    steps: [
      {
        id: 'video-step-1',
        what: 'Temporarily disable HD video in meeting software settings',
        why: 'Standard definition video requires significantly less upload throughput (approx. 500 Kbps vs 2.5+ Mbps for HD).',
        how: 'Open your video app settings (e.g. Zoom Settings > Video) and uncheck "Enable HD".',
      },
      {
        id: 'video-step-2',
        what: 'Connect via wired Ethernet or move closer to Wi-Fi access point',
        why: 'Interactive video requires continuous low-latency UDP streams; Wi-Fi packet retries cause frozen video frames.',
        how: 'Plug into Ethernet or move to a location with full Wi-Fi signal bars before important calls.',
        checkAfter: 'Re-run NetDetect video readiness assessment.',
      },
      {
        id: 'video-step-3',
        what: 'Pause local cloud uploads and backup clients',
        why: 'Cloud file syncing consumes outbound bandwidth needed for video packet transmission.',
        how: 'Pause OneDrive, Dropbox, or Google Drive desktop sync during scheduled video conferences.',
      },
      {
        id: 'video-step-4',
        what: 'Verify your ISP upload plan meets household video call needs',
        why: 'Multiple simultaneous video callers require at least 5–10 Mbps of reliable sustained upload headroom.',
        how: 'Check with your provider if your current upload speed tier supports your household concurrent call volume.',
        requiresIsp: true,
      },
    ],
  },
};

