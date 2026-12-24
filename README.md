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

## Change things
- Text, contact details, experience: `index.html`
- Project titles, categories, order: `src/data.js` (`n` is the file number in `public/media`)
- Colours: the first lines of `src/style.css`
- Showreel: replace `public/media/showreel.mp4` with your own export (16:9, keep the name)
- New project: add `public/media/full/25.mp4`, `loop/25.mp4` (short, muted) and `poster/25.webp`,
  then add an entry with `n: 25` to `src/data.js`

## Good to know
- Videos on the site are compressed (540p vertical) to keep the project under Vercel's upload limit.
  Each one links to the full quality original on Google Drive, so keep that folder public.
- The folder is close to 100 MB, which is the free plan's command-line upload limit. If you add more
  videos, deploy through GitHub or host the videos elsewhere.
- After you have your domain, set `og:image` in `index.html` to the full address
  (https://your-domain/media/og.jpg) so link previews show the image.
