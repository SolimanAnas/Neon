# Neon Rail on Google Play

## Store listing

| Field                 | Suggested entry                               |
| --------------------- | --------------------------------------------- |
| App name              | Neon Rail                                     |
| Developer contact     | Soliman Ana                                   |
| Support email         | solimananas.dev@gmail.com                     |
| App type and category | Game · Arcade                                 |
| Privacy policy        | Use the deployed HTTPS URL for `privacy.html` |
| Support website       | Use the deployed HTTPS URL for `support.html` |

### Short description

Steer around a neon rail, dodge spinning gates and boost for a new best time.

### Full description

Can you find the gap before the next gate arrives? Pilot a ship along the outside of a glowing rail as the course speeds up. Slip between blades, dodge spinning obstacles and time your Boost to earn extra points.

Hold either side of the screen to steer. Touch both sides to double your speed, then lift one finger to steer through the gap. Collect five diamonds to charge a shield, or pick up a heart for another chance after a crash.

Start with Starter or Cruise and unlock four faster levels by clearing gates. Try three ships and five visual themes in portrait or landscape. Best times and progress stay on your device. No sign-in is needed.

### Graphics

- Use `assets/ui/app-icon.png` for the 512 × 512 Play icon and `assets/ui/feature-graphic.png` for the 1024 × 500 feature graphic. The manifest points to matching 192 and 512 px launcher icons.
- Capture at least two representative phone screenshots. Check the final Android package against the web previews, including the launch screen and in-flight controls.

## App content worksheet

These are draft responses for the hosted web game. Recheck the signed PWABuilder package, including all libraries, permissions, analytics, redirects, and any other active versions before submitting.

| Console item        | Draft answer or action                                                                                                                                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App access          | All game functionality is available without login. Level progression is part of play. A reviewer can tap Play on Starter and steer immediately.                                                                                                             |
| Ads                 | No ads in the current game. Check the Android dependencies before confirming.                                                                                                                                                                               |
| Advertising ID      | No use in the web game. Verify the merged Android manifest for `com.google.android.gms.permission.AD_ID` and check SDK behavior.                                                                                                                            |
| Account creation    | None. There is no sign-in, player profile or account deletion flow.                                                                                                                                                                                         |
| Data deletion       | `support.html#delete` explains how to remove local saves and request deletion of support messages. It is not an account deletion URL. Confirm a deletion process covering any data collected off device before claiming a deletion badge.                   |
| Data safety         | Open [the local worksheet](data-safety.html). The top-level collection answer stays pending until the network and SDK review below.                                                                                                                         |
| IARC content rating | Choose Game. The game shows abstract spacecraft collisions, light bursts and obstacle avoidance. No blood, realistic injury, sexual content, profanity, gambling, chat or purchases were found. Describe the actual release and let IARC assign the rating. |
| Target audience     | Choose the intended age groups based on the actual audience and marketing. Review Families requirements if targeting children. Content rating alone does not establish the target audience.                                                                 |
| Other declarations  | The current game has no health, financial, news, government, user-generated content or real-money features. Recheck each applicable Console prompt.                                                                                                         |

## Data safety review

1. Compare the signed bundle and the deployed game. Audit startup, offline launch, updates, gameplay, crashes and external links. Include the network activity of the website you control inside the wrapper.
2. The web source uses local storage for records, level progress, selected ship, theme, level and sound. Inputs and rendering capability checks stay local. No game telemetry or player identifiers are sent by the game code. Local-only processing is outside the collection definition.
3. Check the actual host (GitHub Pages) and its access logs. Typefaces and Three.js are self-hosted, so no third-party font or CDN requests are made. Verify the hosting provider’s purposes, retention, subprocessors and terms, including security logs and any independent use. Classify transmitted data by actual use. For example, deriving a city from IP requires evaluating approximate location. A qualifying processor can be exempt from sharing while collection still applies.
4. If a required type is transmitted, select **Yes** and complete each applicable type, handling, purpose, security and deletion answer. In-memory real-time processing still belongs on the form. Choose **No** only after establishing that no reportable data is collected or shared across the release. Never infer that answer from the absence of ads.
5. The worksheet runs in a browser and exports the [Google sample CSV format](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en). Save a copy of any current Console responses. Compare the export with the current Console template before importing. Complete any additional live questions and review the preview.

## PWABuilder release checklist

- Publish the game and both HTML pages together on a public HTTPS origin. Test the pages signed out. Use the policy URL in Play Console and check the menu link. Do not use a repository edit link or a PDF.
- **Before publishing the policy:** Confirm the contact mailbox and actual handling of support correspondence, including retention and deletion, and document the verified practice here. Do not publish a fixed retention period unless it is operationally enforced. Confirm hosting log behavior, update the policy date as needed, and check that the developer details match the Play listing.
- **Before submitting Data safety:** Keep the declaration pending until the signed PWABuilder package and the deployed game have been verified together. Review host logs, third-party requests, and the Android dependencies before completing it.
- In PWABuilder, check the manifest, scope and launcher icon preview. Verify the Android package name and signing certificate association in `/.well-known/assetlinks.json` on the origin using the Play app signing certificate.
- Test a signed build through an internal track. Verify normal and offline launch, Back, landscape, the contact link, and updates before completing declarations.
- Review [Google Play User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) and [store asset guidance](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) each release.
