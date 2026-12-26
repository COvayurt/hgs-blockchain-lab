# BBG664 — HGS Revenue Settlement

Hacettepe University, Informatics Institute, Fall 2026–2027

**Abdullah Canberk Ovayurt and Şeyda Benli**

A course project demonstrating HGS toll passage registration, fee collection, and revenue distribution to motorway operators on a permissioned blockchain. The application uses four Hyperledger Besu validators (KGM, PTT, Otoyol A.Ş., and ERG), QBFT consensus, a Solidity smart contract, a Fastify API, and a React interface. Turkish lira balances are simulated. Transaction, receipt, and block data come from a real local Besu network.

| Interface | Local address |
| --- | --- |
| HGS application | [http://127.0.0.1:8080](http://127.0.0.1:8080) |
| Blockchain explorer | [http://127.0.0.1:8080/explorer](http://127.0.0.1:8080/explorer) |

## 1. Run with an AI coding agent

Clone the repository and open its root directory in Codex, Claude Code, or another coding agent with terminal access. Give the agent the following prompt.

```text
Run the BBG664 HGS revenue settlement project in this repository on my local machine.

First read AGENTS.md at the repository root and hgs-blockchain-lab/AGENTS.md.
Read hgs-blockchain-lab/docs/project-context.md and
hgs-blockchain-lab/docs/progress.md for the project context and latest progress.

Run application commands from the hgs-blockchain-lab/ directory.
Check that Node 24.22.3, npm 11.19.1, Docker Engine, and Docker Compose are available.
If a local Node distribution is available, use the PATH setting in the project instructions.
Check the current service status using Docker and the localhost API.

If the system is already running, verify its health. If an existing setup is stopped,
restart it with the same blockchain and deployment. For a fresh installation,
follow the manual setup instructions in the README in order.

Preserve existing blockchain data, keys, balances, and Docker volumes.
Do not reset or delete data without my explicit approval. Do not run tests that submit
HGS transactions as part of the initial health check.

Verify that the application responds on localhost, check /api/ready, and inspect the
four QBFT validators using /api/chain/status. If an error occurs, inspect the relevant
service logs and resolve it safely. Share the working URLs and leave the application running.
```

The agent needs terminal access, access to the Docker daemon, and access to package and container image sources for the initial setup. Start Docker Desktop if necessary and grant the required local Docker permissions.

## 2. Run manually

### Prerequisites

- Docker Desktop (Docker Engine and Compose v2) must be running.
- Node.js **24.22.3** and npm **11.19.1** must be installed.
- The setup was verified on macOS with Apple Silicon (ARM64). Allocate sufficient RAM to Docker. Approximately 8 GB was allocated in the development environment. Compatibility with other platforms must be evaluated because the Docker image digests are pinned.
- `127.0.0.1:8080` must be available on the host, and `172.29.166.0/24` must be available for the Docker network.
- Internet access is required to obtain the initial packages and container images. With the images already available, normal operation is entirely local.

### First-time setup

Run the following commands from the repository root in a terminal.

```sh
cd hgs-blockchain-lab
node --version
npm --version
docker info --format '{{.ServerVersion}}'
docker compose version
```

If the project-specific local Node distribution has already been downloaded on this machine, you can set the following PATH before running `node` and `npm`.

```sh
export PATH="$PWD/.local/node-v24.22.3-darwin-arm64/bin:$PATH"
```

Once the required versions are available, install the packages, initialize the network, build the images, and start the services.

```sh
npm ci --ignore-scripts
npm run init:network
npm run lab:build
npm run lab:up
```

`init:network` generates the local development identities and genesis configuration during the first setup. Compose starts the four Besu validators, deploys the smart contract or verifies and reuses the existing deployment, then starts the API and web interface.

### Startup and health checks

There are six continuously running services, consisting of four Besu validators, the API, and the web server. The `storage-init` and `deploy` jobs may appear as `Exited (0)` after completing successfully. The services may take a few minutes to become ready.

```sh
docker compose ps -a
curl --fail http://127.0.0.1:8080/api/ready
curl --fail http://127.0.0.1:8080/api/chain/status
```

Once the services are ready, open **[http://127.0.0.1:8080](http://127.0.0.1:8080)** in your browser. The Besu RPC and API ports are accessible only on the internal Docker networks.

### Restart an existing installation

Run `cd hgs-blockchain-lab` from the repository root. With the images and network configuration already available, you can start the project without downloading new images.

```sh
docker compose up -d --no-build --pull never
docker compose ps -a
curl --fail http://127.0.0.1:8080/api/ready
```

The blockchain history and active contract are preserved when using the same `.local` network configuration, keys, and Docker volumes. If the source code or images have changed, run `npm run lab:build` first.

### Stop the application

Run the following command from the application directory.

```sh
docker compose stop
```

Resume with `docker compose up -d --no-build --pull never`. Commands such as `docker compose down --volumes` and reset operations can delete blockchain data. See the [reset guide](hgs-blockchain-lab/docs/user-guide/reset.md) for data deletion and genesis regeneration procedures.

### Troubleshooting

```sh
docker compose ps -a
docker compose logs --tail=100 besu-ptt
docker compose logs --tail=100 deploy
docker compose logs --tail=100 api
docker compose logs --tail=100 web
```

If the API is still starting, repeat the health check once the services are ready. If the API container has been recreated, run `docker compose restart web`. For detailed setup and operation instructions, see the [local setup guide](hgs-blockchain-lab/docs/user-guide/local-setup.md).

## 3. Using the application

1. Select a vehicle and route in the Passage (`Geçiş`) tab.
2. Register the passage on the blockchain on behalf of the relevant motorway operator.
3. Collect the toll fee on behalf of PTT.
4. Distribute the revenue on behalf of PTT. Settlement is complete after the third blockchain transaction.
5. Inspect transactions, blocks, and revenue distribution in the History (`Geçmiş`), Settlement (`Mutabakat`), and Blockchain Explorer screens.

[Demo guide](hgs-blockchain-lab/docs/demo-guide.md)

## 4. Technical documentation

- [Application README](hgs-blockchain-lab/README.md)
- [Agent instructions](hgs-blockchain-lab/AGENTS.md)
- [Project context and technical architecture](hgs-blockchain-lab/docs/project-context.md)
- [Architecture diagrams](hgs-blockchain-lab/docs/architecture/high-level-architecture.md)
- [Test results](hgs-blockchain-lab/docs/testing/test-results.md)
