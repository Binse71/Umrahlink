# Umrah Link iOS

Native SwiftUI client for the existing Django API.

## Open in Xcode

Open `UmrahLink.xcodeproj`, select an iPhone Simulator, and press Run.

The development API URL is configured in `UmrahLink/AppConfig.swift` as
`http://127.0.0.1:8000/api/`. Keep the Django server running while using the
simulator. A physical iPhone cannot use the Mac's `127.0.0.1`; change the host
to the Mac's LAN IP and run Django on `0.0.0.0:8000` for device testing.
