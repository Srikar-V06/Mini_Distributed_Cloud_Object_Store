# Mini Distributed Cloud Object Store

Upload a file and watch how a controller splits it into ordered 1 MiB chunks, stores two replicas on distinct workers, and recovers from a worker outage. The local browser console shows chunk placement, lets you edit metadata, and verifies downloads with SHA-256.

## Run locally

1. Start Docker Desktop with Linux containers and make sure Node.js 20 or later is installed. Open PowerShell and clone the project. If you already have a checkout, open PowerShell in its root and go to step 2.

   ```powershell
   git clone https://github.com/Srikar-V06/Mini_Distributed_Cloud_Object_Store.git
   cd Mini_Distributed_Cloud_Object_Store
   ```

2. Start the controller and four workers, then launch the frontend. Keep this terminal open.

   ```powershell
   docker compose up -d --build
   node frontend/dev.mjs
   ```

3. Open the [local console](http://127.0.0.1:5173). Wait for **Controller online**, then open **Cluster** and confirm that all four workers are alive. If the controller stays unavailable, run `docker compose ps` and `docker compose logs --tail 50 controller` in a second terminal at the repository root.

## Test through the console

| Step | Action | Expected result |
| --- | --- | --- |
| 1. Upload | In **Test bench**, select **1 MiB + 1 byte**, click **Prepare upload**, keep the generated metadata, then click **Upload object**. | HTTP 201. In **Chunk placement**, chunk 0 is 1 MiB and chunk 1 is 1 byte. Each has two distinct holders and shows **2 / 2 effective**. |
| 2. Edit and verify | Note the object ID and checksum. Apply the metadata patch `{"reviewed":true}`, then click **Download & verify**. | The custom field appears, the object checksum stays the same, and the console reports **SHA-256 matched**. |
| 3. Test recovery | On this disposable sample, use **Manual worker controls** to stop one holder of chunk 0. Download again. Click **Refresh placement** periodically, then restart the stopped worker. | The surviving copy serves a verified download. With spare workers available, repair restores two effective replicas. The stop affects the entire local worker. |
| 4. Delete | Choose **Delete object**, confirm, then use **Objects → Find by ID** with the saved ID. | Deletion returns HTTP 204 and the lookup returns HTTP 404. |

For targeted bit flips and the case where every reachable copy of a chunk is damaged, follow the [manual replica recovery walkthrough](tests/manual-console.md#manual-replica-recovery).

## Run the automated tests

1. **Service tests (70 cases).** With Docker running and Python 3.12 installed, open a second PowerShell terminal at the repository root. The suite creates and cleans up its own cluster. Pytest prints a verdict for each numbered case and a final summary.

   ```powershell
   python -m venv "$env:TEMP\store-test-env"
   & "$env:TEMP\store-test-env\Scripts\python.exe" -m pip install -r tests/requirements.txt
   & "$env:TEMP\store-test-env\Scripts\python.exe" -m pytest tests/test_store.py -v -rs --tb=short
   ```

2. **Browser tests.** With the local console running and Microsoft Edge installed, run the following from the same directory. The suite drives the real UI and checks upload, placement, metadata, verified download, and deletion. See the [verification guide](tests/README.md) for individual cases and Chromium setup.

   ```powershell
   npm.cmd ci --prefix tests
   npm.cmd test --prefix tests
   ```

3. **Shut down.** Press Ctrl+C in the frontend terminal, then run `docker compose down`. The named volumes retain stored objects between runs.
