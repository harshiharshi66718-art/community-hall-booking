# Put CivicSpace online (free)

Render runs the website. Turso stores the data. Both run on their own servers, so your PC can be off.

## 1. Upload the code to GitHub
1. Unzip the download.
2. Sign in at https://github.com, click **New repository**, name it `civicspace`, choose **Private**, create it.
3. Click **uploading an existing file**.
4. Open the unzipped `civicspace` folder, select **everything inside it**, and drag it onto the page.
5. Click **Commit changes**. `render.yaml` and `package.json` must be at the top level of the repository.

## 2. Create the database
1. Sign up at https://turso.tech (free).
2. Create a database named `civicspace`. If asked for a region, pick Mumbai, or the closest to Singapore.
3. Copy the database URL (starts with `libsql://`).
4. Create a token with **read and write** access and copy it.

## 3. Create the website
1. Sign up at https://render.com using your GitHub account.
2. Click **New > Blueprint** and select your `civicspace` repository.
3. Fill in:
   - `ADMIN_EMAIL`: your email
   - `ADMIN_PASSWORD`: a new password, at least 10 characters
   - `TURSO_DATABASE_URL`: the URL from step 2
   - `TURSO_AUTH_TOKEN`: the token from step 2
4. Click **Apply** and wait for the status to show **Live**.
5. Open the `.onrender.com` link. Sign in under **Administrator**.

`ADMIN_EMAIL` and `ADMIN_PASSWORD` are used only on the first start with an empty database.
Changing them later does not change the account.

## 4. Check it
- Register a normal user and request a booking.
- Sign in as admin and approve it.
- Add a hall with a photo.
- In Render, click **Manual Deploy > Restart service**, then confirm the booking and photo are still there.

The six starting halls are sample data. Edit or delete them in the admin console.

## Good to know
- The free plan sleeps after 15 minutes without visitors. The next visit takes about a minute to load.
  A paid Render instance does not sleep.
- New QR code for your live link: `npm install`, then `node generate-qr.js https://YOUR-NAME.onrender.com`
- Never put your Turso token or passwords in the code or on GitHub.

## If the deploy fails
Open **Logs** in Render and read the last lines. A missing setting is named there.
