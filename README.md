# Hearthsheet builds

Ready-to-install builds of [Hearthsheet](https://github.com/AnIdiotMods/hearthsheet). The source code is on the `main` branch.

## 0.7.1 (latest)

New in 0.7.1: **custom abilities work like the standard six.** Add one (say, Soul) with "Add ability…" on the Abilities & Skills tab, and it can be a class's **spellcasting ability** (save DC, spell attack and prepared spells; pick it with "edit" on the Spells tab, or name it in a homebrew class in the Creator), the ability of a **custom attack**, the target of **modifiers** ("soul +2", "soul 18", "soul save +1", "soul modifier +1"), and a word in **formulas** (1d8+SOUL damage, a 4×SOUL+LVL tracker). Everything else is as in 0.7.0, below. Every download is also on the [release page](https://github.com/AnIdiotMods/hearthsheet/releases/tag/v0.7.1).

| System | Download | Notes |
| --- | --- | --- |
| Windows 10/11 | [Hearthsheet_0.7.1_x64-setup.exe](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet_0.7.1_x64-setup.exe) | Installs for your user only, over 0.7.0, 0.6.0 or 0.5.0, keeping your data. 0.6.0 and 0.7.0 also offer this update themselves. |
| Windows (IT / managed installs) | [Hearthsheet_0.7.1_x64_en-US.msi](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet_0.7.1_x64_en-US.msi) | For deploying with Group Policy or Intune. |
| Linux (any) | [Hearthsheet_0.7.1_amd64.AppImage](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet_0.7.1_amd64.AppImage) | Make it executable, then run it. Updates itself. |
| Debian / Ubuntu | [Hearthsheet_0.7.1_amd64.deb](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet_0.7.1_amd64.deb) | |
| Fedora / openSUSE | [Hearthsheet-0.7.1-1.x86_64.rpm](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet-0.7.1-1.x86_64.rpm) | |
| macOS 11+ (Apple silicon and Intel) | [Hearthsheet_0.7.1_universal.dmg](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet_0.7.1_universal.dmg) | Open it and drag Hearthsheet to Applications (replace the old one). 0.6.0 and 0.7.0 also offer this update themselves. The app alone: [Hearthsheet_0.7.1_macOS.app.tar.gz](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet_0.7.1_macOS.app.tar.gz). First open: see Installing below. |
| iPhone / iPad (iOS 15+) | [Hearthsheet_0.7.1_iOS-unsigned.ipa](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet_0.7.1_iOS-unsigned.ipa) | Install with a sideloading tool; see Installing below. |
| Any browser, no install | [Hearthsheet_0.7.1.html](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet_0.7.1.html) | The whole app in one file (right-click the link and choose **Save link as**). Open it in Chrome or Edge; it works offline, compendium included. Your data stays in that browser and is tied to where the file is: keep it in one folder, and export your characters and compendiums to move them. See [The single HTML file](https://github.com/AnIdiotMods/hearthsheet#the-single-html-file). |
| Android 7+ | [Hearthsheet_0.7.1_android.apk](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet_0.7.1_android.apk) | Signed with the same key as 0.6.0 and 0.7.0, so it installs over them and keeps your data. (Coming from 0.5.0 or earlier, see the 0.6.0 note below.) The [.aab](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/Hearthsheet_0.7.1_android.aab) is for the Play Store. |

Checksums: [SHA256SUMS.txt](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.1/SHA256SUMS.txt).

## 0.7.0 (previous)

New in 0.7.0: **level up several levels at once** (each level's choices in turn); **Race, Class and Background descriptions** while creating a character; **change race or background** later; **custom attacks**; features that use another ability (Hex Warrior, Rakish Audacity, "AC equals 10 + …") and uses written only in a feature's text ("once … until you finish a long rest") are **applied from their description**; ability scores up to 100; **spell points** can cast any level while points remain. The **Creator** makes classes with saving throws, skills, uses, swappable options and spells per level, and **Trackers** from scratch (a formula such as 4×CHA + level, a lowest value, what a rest does). **Campaigns** ask "Are you the DM?" and give the DM a **DM Screen** to pin notes, trackers, rolls, pictures and the party's numbers. Imports refuse the wrong kind of file, and a full test of every class, subclass, race, feat and item fixed many rules details (death saves, multiclassing requirements, dwarves in heavy armor, magic items that can be attuned, and more). Every download is also on the [release page](https://github.com/AnIdiotMods/hearthsheet/releases/tag/v0.7.0).

| System | Download | Notes |
| --- | --- | --- |
| Windows 10/11 | [Hearthsheet_0.7.0_x64-setup.exe](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet_0.7.0_x64-setup.exe) | Installs for your user only, over 0.6.0 or 0.5.0, keeping your data. 0.6.0 also offers this update itself. |
| Windows (IT / managed installs) | [Hearthsheet_0.7.0_x64_en-US.msi](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet_0.7.0_x64_en-US.msi) | For deploying with Group Policy or Intune. |
| Linux (any) | [Hearthsheet_0.7.0_amd64.AppImage](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet_0.7.0_amd64.AppImage) | Make it executable, then run it. Updates itself. |
| Debian / Ubuntu | [Hearthsheet_0.7.0_amd64.deb](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet_0.7.0_amd64.deb) | |
| Fedora / openSUSE | [Hearthsheet-0.7.0-1.x86_64.rpm](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet-0.7.0-1.x86_64.rpm) | |
| macOS 11+ (Apple silicon and Intel) | [Hearthsheet_0.7.0_universal.dmg](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet_0.7.0_universal.dmg) | Open it and drag Hearthsheet to Applications (replace the old one). 0.6.0 also offers this update itself. The app alone: [Hearthsheet_0.7.0_macOS.app.tar.gz](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet_0.7.0_macOS.app.tar.gz). First open: see Installing below. |
| iPhone / iPad (iOS 15+) | [Hearthsheet_0.7.0_iOS-unsigned.ipa](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet_0.7.0_iOS-unsigned.ipa) | Install with a sideloading tool; see Installing below. |
| Any browser, no install | [Hearthsheet_0.7.0.html](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet_0.7.0.html) | The whole app in one file (right-click the link and choose **Save link as**). Open it in Chrome or Edge; it works offline, compendium included. Your data stays in that browser and is tied to where the file is: keep it in one folder, and export your characters and compendiums to move them. See [The single HTML file](https://github.com/AnIdiotMods/hearthsheet#the-single-html-file). |
| Android 7+ | [Hearthsheet_0.7.0_android.apk](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet_0.7.0_android.apk) | Signed with the same key as 0.6.0, so it installs over 0.6.0 and keeps your data. (Coming from 0.5.0 or earlier, see the 0.6.0 note below.) The [.aab](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/Hearthsheet_0.7.0_android.aab) is for the Play Store. |

Checksums: [SHA256SUMS.txt](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.7.0/SHA256SUMS.txt).

## 0.6.0

New in 0.6.0: **updates install themselves** on Windows, macOS and Linux (the app checks when it starts, or from Settings → Updates, installs over itself, restarts and keeps your data; phones show the new version with a download link). A **Subclasses** tab in the compendium, the **spell points** rule (a switch on each character's Spells tab), and magic items whose bonus is only in their name or description now count (**+2 Studded Leather Armor**, +1 Shield, +1 weapons, spellcasting foci, Ring and Cloak of Protection, Gauntlets of Ogre Power and more). Settings has **Donate on Ko-fi** and **Report a bug**. Every download is also on the [release page](https://github.com/AnIdiotMods/hearthsheet/releases/tag/v0.6.0).

| System | Download | Notes |
| --- | --- | --- |
| Windows 10/11 | [Hearthsheet_0.6.0_x64-setup.exe](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet_0.6.0_x64-setup.exe) | Installs for your user only, over 0.5.0, keeping your data. Later versions install themselves. |
| Windows (IT / managed installs) | [Hearthsheet_0.6.0_x64_en-US.msi](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet_0.6.0_x64_en-US.msi) | For deploying with Group Policy or Intune. |
| Linux (any) | [Hearthsheet_0.6.0_amd64.AppImage](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet_0.6.0_amd64.AppImage) | Make it executable, then run it. Updates itself. |
| Debian / Ubuntu | [Hearthsheet_0.6.0_amd64.deb](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet_0.6.0_amd64.deb) | |
| Fedora / openSUSE | [Hearthsheet-0.6.0-1.x86_64.rpm](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet-0.6.0-1.x86_64.rpm) | |
| macOS 11+ (Apple silicon and Intel) | [Hearthsheet_0.6.0_universal.dmg](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet_0.6.0_universal.dmg) | Open it and drag Hearthsheet to Applications (replace the old one). Later versions install themselves. The app alone: [Hearthsheet_0.6.0_macOS.app.tar.gz](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet_0.6.0_macOS.app.tar.gz). First open: see Installing below. |
| iPhone / iPad (iOS 15+) | [Hearthsheet_0.6.0_iOS-unsigned.ipa](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet_0.6.0_iOS-unsigned.ipa) | Install with a sideloading tool; see Installing below. |
| Any browser, no install | [Hearthsheet_0.6.0.html](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet_0.6.0.html) | The whole app in one file (right-click the link and choose **Save link as**). Open it in Chrome or Edge; it works offline, compendium included. Your data stays in that browser and is tied to where the file is: keep it in one folder, and export your characters and compendiums to move them. See [The single HTML file](https://github.com/AnIdiotMods/hearthsheet#the-single-html-file). |
| Android 7+ | [Hearthsheet_0.6.0_android.apk](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet_0.6.0_android.apk) | **One time only:** 0.6.0 is signed with a new, permanent key, so Android will not install it over 0.5.0 or earlier. Export your characters, campaigns and compendiums first, uninstall the old app, install this one and import them again. From now on, new versions install over it. The [.aab](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/Hearthsheet_0.6.0_android.aab) is for the Play Store. |

There is no portable Windows zip this time: a portable copy cannot update itself in place. The Healer class is still in [0.5.0/Healer-5.5e-homebrew.xml](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Healer-5.5e-homebrew.xml). Checksums: [SHA256SUMS.txt](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.6.0/SHA256SUMS.txt).

## 0.5.0

New in 0.5.0: a **Campaigns** tab for the DM (players and NPCs, an initiative and damage tracker, battle maps with tokens and drawing, notes with pictures, export and import as one file), a **Rules** encyclopedia (beginner's guide, rules by topic, search, notes, import your own rulebooks), and a cookie to click. Also fixes: Cleric domain and similar always-prepared spells, full hit points for Hill Dwarves, spaces in names, file names on Android, and more.

| System | Download | Notes |
| --- | --- | --- |
| Windows 10/11 | [Hearthsheet_0.5.0_x64-setup.exe](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet_0.5.0_x64-setup.exe) | Installs for your user only. Installs over 0.4.0 and keeps your data. |
| Windows (no install) | [Hearthsheet_0.5.0_x64-portable.zip](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet_0.5.0_x64-portable.zip) | Unzip and run `Hearthsheet.exe`. |
| Windows (IT / managed installs) | [Hearthsheet_0.5.0_x64_en-US.msi](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet_0.5.0_x64_en-US.msi) | For deploying with Group Policy or Intune. |
| Linux (any) | [Hearthsheet_0.5.0_amd64.AppImage](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet_0.5.0_amd64.AppImage) | Make it executable, then run it. |
| Debian / Ubuntu | [Hearthsheet_0.5.0_amd64.deb](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet_0.5.0_amd64.deb) | |
| Fedora / openSUSE | [Hearthsheet-0.5.0-1.x86_64.rpm](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet-0.5.0-1.x86_64.rpm) | |
| macOS 11+ (Apple silicon and Intel) | [Hearthsheet_0.5.0_universal.dmg](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet_0.5.0_universal.dmg) | Open it and drag Hearthsheet to Applications (replace the old one). The app alone: [Hearthsheet_0.5.0_macOS.app.tar.gz](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet_0.5.0_macOS.app.tar.gz). First open: see Installing below. |
| iPhone / iPad (iOS 15+) | [Hearthsheet_0.5.0_iOS-unsigned.ipa](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet_0.5.0_iOS-unsigned.ipa) | Install with a sideloading tool; see Installing below. |
| Android 7+ | [Hearthsheet_0.5.0_android.apk](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet_0.5.0_android.apk) | Signed with the same key as 0.4.0, so it installs as an update and keeps your data. The [.aab](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Hearthsheet_0.5.0_android.aab) is for the Play Store. |

[Healer-5.5e-homebrew.xml](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/Healer-5.5e-homebrew.xml) is the Healer class (Spaghetti0's homebrew) converted for Hearthsheet: import it under Compendium → Import XML. Checksums: [SHA256SUMS.txt](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.5.0/SHA256SUMS.txt).

## Installing

**macOS, first open:** the app is not signed by an Apple developer yet, so macOS says it can't check it for malware. Choose Done, then open System Settings → Privacy & Security and click **Open Anyway** next to Hearthsheet. On macOS 14 and earlier you can instead right-click the app and choose Open.

**iPhone / iPad:** Apple only lets apps from the App Store or TestFlight install directly. Until there is an Apple Developer account, install the `.ipa` with a sideloading tool such as [Sideloadly](https://sideloadly.io) or [AltStore](https://altstore.io), which signs it with your own free Apple ID as it installs. On iOS 16 and later, turn on Settings → Privacy & Security → Developer Mode when asked. Apps installed this way with a free Apple ID stop opening after 7 days; install it again (AltStore can refresh it for you).

The macOS and iPhone apps are built on GitHub's Mac machines by the release workflow on the `main` branch (Actions tab).

These builds are not code-signed by Microsoft or Apple yet, so Windows SmartScreen ("Windows protected your PC" → More info → Run anyway) warns the first time. Each version folder has a SHA256SUMS.txt.

## 0.4.0 (older)

| System | Download | Notes |
| --- | --- | --- |
| Windows 10/11 | [Hearthsheet_0.4.0_x64-setup.exe](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Hearthsheet_0.4.0_x64-setup.exe) | Installs for your user only. |
| Windows (no install) | [Hearthsheet_0.4.0_x64-portable.zip](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Hearthsheet_0.4.0_x64-portable.zip) | Unzip and run `Hearthsheet.exe`. |
| Linux (any) | [Hearthsheet_0.4.0_amd64.AppImage](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Hearthsheet_0.4.0_amd64.AppImage) | Make it executable, then run it. |
| Debian / Ubuntu | [Hearthsheet_0.4.0_amd64.deb](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Hearthsheet_0.4.0_amd64.deb) | |
| Fedora / openSUSE | [Hearthsheet-0.4.0-1.x86_64.rpm](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Hearthsheet-0.4.0-1.x86_64.rpm) | |
| macOS 11+ (Apple silicon and Intel) | [Hearthsheet_0.4.0_universal.dmg](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Hearthsheet_0.4.0_universal.dmg) | Open it and drag Hearthsheet to Applications. The app alone: [Hearthsheet_0.4.0_macOS.app.tar.gz](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Hearthsheet_0.4.0_macOS.app.tar.gz). First open: see Installing above. |
| iPhone / iPad (iOS 15+) | [Hearthsheet_0.4.0_iOS-unsigned.ipa](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Hearthsheet_0.4.0_iOS-unsigned.ipa) | Install with a sideloading tool; see Installing above. |
| Android 7+ | [Hearthsheet_0.4.0_android.apk](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Hearthsheet_0.4.0_android.apk) | Allow installing from your browser or file manager when asked. The [.aab](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Hearthsheet_0.4.0_android.aab) is for the Play Store. |

[Healer-5.5e-homebrew.xml](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/Healer-5.5e-homebrew.xml) is the Healer class (Spaghetti0's homebrew) converted for Hearthsheet: import it under Compendium → Import XML.

Checksums for 0.4.0: [SHA256SUMS.txt](https://github.com/AnIdiotMods/hearthsheet/raw/builds/0.4.0/SHA256SUMS.txt).
