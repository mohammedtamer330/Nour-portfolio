# Nourelden Naser portfolio

## Put it online (about 3 minutes)
1. Install Node.js (LTS) from nodejs.org.
2. Unzip, open a terminal inside the `nourelden-portfolio` folder.
3. Run `npx vercel login`, then `npx vercel --prod`. Accept the default answers.
   Vercel prints your live link.

Using GitHub instead: push this folder to a repository, then "Add New Project" on vercel.com.

## Run it on your computer
    npm install
    npm run dev

Do not double-click `index.html`: it is source code and shows up broken without the step above.
To look at the site without installing anything, open the separate `nourelden-review.html` file in Chrome, Edge or Safari.

## New videos from Google Drive
Upload a video to the public Drive folder and it appears on the site within about two minutes,
first in the list and marked "New". Nothing to redeploy.

- Name the file `Client - Title.mp4` to get a clean card and add it to the client filter.
- Put it in a sub-folder called `Courses`, `Brands` or `Motion` to set its category.
- New videos play in Drive's own player. Videos already built into the site are compressed copies.
- The folder must stay shared as "Anyone with the link".
- This reads Drive's public folder page. Google could change that page, so for a sturdier setup add a
  Drive API key in Vercel: Settings, Environment Variables, `GOOGLE_API_KEY`, then redeploy.
- To use another folder, set `DRIVE_FOLDER_ID` the same way.

## Change things
- Text, contact details, experience: `index.html`
- Project titles, clients, categories, order: `src/data.js` (`n` is the file number in `public/media`)
- Colours: the first lines of `src/style.css`
- His photo in the opening: `public/media/me.webp` (square, on the amber background)
- What orbits him: the `.sat` items in `index.html`
- The ring in The work: the vertical videos in `src/data.js`
- CV: replace `public/media/Nourelden-Naser-CV.pdf` and its picture `public/media/cv.webp`
- The headline project (Boss Level): the first entry in `src/data.js`
- Montage in the showreel: replace `public/media/montage.mp4` and the lighter `montage-phone.mp4` with your own export (16:9, keep the names)

## Good to know
- Built-in videos are compressed (540p vertical) to keep the project small. Each links to the full
  quality original on Drive.
- After you have your domain, set `og:image` in `index.html` to the full address
  (https://your-domain/media/og.jpg) so link previews show the image.
