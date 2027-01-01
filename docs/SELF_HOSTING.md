# Self-hosting the Core web application

The supported target of this first container configuration is the production
Next.js web application on a single Linux container. There is no Core
database server, remote archive service, synchronization or account system.
The container serves application assets and the shipped local catalog.
Your personal archive lives in your browser, not in the container.

## Build and run

From a clean checkout at the repository root, with Docker available:

```sh
docker build -t open-personal-tracking:local .
docker run --rm --name opt -p 127.0.0.1:3000:3000 open-personal-tracking:local
```

Open http://localhost:3000/app-shell. The build uses the repository lockfiles
and the Node version used in CI. It needs network access to download
dependencies and build-time Google fonts. No provider token is required or
embedded; optional TMDB lookups are unavailable in this default image.
Next.js telemetry is disabled at build and runtime. The process runs as
the unprivileged node user. No database or host archive volume is needed.

For a remote host, put the container behind a TLS reverse proxy and use a
stable HTTPS origin. Service workers require a secure context; localhost
is suitable for local testing. Exposing a web server does not establish
authentication or secure a private network. Configure host access separately
if the application should not be publicly reachable.

## Upgrade and backup

Export the complete JSON archive before changing versions or origins.
Rebuild from a reviewed commit and replace the container. A browser's
scheme, host, port and profile identify its storage; changing these can
appear to lose the library even though the old origin still has it.
Restore a compatible export explicitly at the new origin. Removing a
container does not back up or delete browser storage. Clearing site data
can remove the archive and offline cache. See [data ownership](DATA_OWNERSHIP.md)
and [offline support](OFFLINE.md).

## Verification

The container CI workflow builds the image from the checkout, starts it
and checks the app shell and service-worker asset over HTTP. It complements
the existing browser recovery and offline tests, not a replacement for
them. A failed build (including unavailable font downloads) is a failed
verification, not a successful release. Do not claim a target or CPU
architecture is supported until it has been tested. This configuration
does not publish an image or configure remote infrastructure.
