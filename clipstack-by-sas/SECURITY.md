# Security Policy

## Supported versions

Security fixes are made for the latest release.

| Version | Supported |
| --- | --- |
| 1.0.x | Yes |

## Reporting a vulnerability

Please **don't open a public issue** for security problems.

Report it privately using GitHub's **Security → Report a vulnerability** tab on this repository. If that option isn't available, get in touch through [sasverse.netlify.app](https://sasverse.netlify.app) and include:

- what the problem is and how to reproduce it,
- the app version and macOS version,
- the impact you think it has.

You'll get a reply as soon as the maintainer can manage, and you'll be credited in the fix if you'd like.

## Things to know

- ClipStack by SAS stores your clipboard history **unencrypted** on your Mac, in `~/Library/Application Support/ClipStack by SAS/`.
- The app makes no network requests.
- Builds are ad-hoc signed and **not notarized** by Apple.
