# WSL Network Access Fix

## The Problem
WSL2 uses a virtual network (172.20.x.x) that is NAT'd through Windows. Your phone cannot directly reach the WSL IP address.

## Solution 1: Tunnel Mode (Easiest)

Use Expo's tunnel feature to create a public URL:

```bash
cd /home/RAFSuNX/wallhaven_navigation_extension/ExpWalls
npm start -- --tunnel
```

This creates a public URL that works from anywhere. Scan the QR code from Expo Go.

**Pros:**
- Works immediately
- No network configuration needed
- Works on any network

**Cons:**
- Slightly slower than LAN
- Requires internet connection

## Solution 2: Windows Port Forwarding

Forward port 8081 from Windows to WSL:

**Step 1: Get your WSL IP**
```bash
# In WSL, run:
hostname -I
# Your WSL IP: 172.20.32.158
```

**Step 2: Forward port in Windows PowerShell (as Administrator)**
```powershell
netsh interface portproxy add v4tov4 listenport=8081 listenaddress=0.0.0.0 connectport=8081 connectaddress=172.20.32.158
```

**Step 3: Allow through Windows Firewall**
```powershell
New-NetFirewallRule -DisplayName "Expo Dev Server" -Direction Inbound -LocalPort 8081 -Protocol TCP -Action Allow
```

**Step 4: Start Expo normally**
```bash
npm start
```

**Step 5: Connect from phone**
Use your Windows LAN IP in Expo Go: `exp://10.9.0.199:8081`

**To remove port forwarding later:**
```powershell
netsh interface portproxy delete v4tov4 listenport=8081 listenaddress=0.0.0.0
```

## Solution 3: Access via Windows IP

**Step 1: Set up port forwarding (see Solution 2)**

**Step 2: Find Windows LAN IP**
In Windows PowerShell:
```powershell
ipconfig
# Look for "Wireless LAN adapter Wi-Fi" or "Ethernet adapter"
# IPv4 Address: 10.9.0.X
```

**Step 3: Start Expo with LAN hostname**
```bash
REACT_NATIVE_PACKAGER_HOSTNAME=10.9.0.199 npm start
```

**Step 4: Connect from Expo Go**
Manually enter: `exp://10.9.0.199:8081`

## Recommended: Use Tunnel Mode

For development, tunnel mode is the easiest:

```bash
npm start -- --tunnel
```

Just scan the QR code and it works.

## Current Network Info

- WSL IP: 172.20.32.158
- Windows Host IP (from WSL): 10.255.255.254
- Your Windows LAN IP: 10.9.0.199 (assuming)
- Phone IP: 10.9.0.199

## Verify Connection

After starting server, test from Windows:
```powershell
curl http://localhost:8081/status
```

Should return: `packager-status:running`
