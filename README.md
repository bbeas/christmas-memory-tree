# Luminous Memories

[Open Luminous Memories](https://bbeas.github.io/christmas-memory-tree/)

Luminous Memories is an interactive Christmas photo album. Light up a tree made of golden particles, rotate it, then select a light to scatter the particles into a starry sky. Your photos appear as instant prints scattered among clusters of stars. Bring a photo to the front to open it and add a handwritten-style note.

The app runs entirely in the browser on desktop and mobile. It uses TypeScript, Three.js, MediaPipe, and Vite. You can try it without a camera, account, or backend.

## Run locally

With Node.js 20 or 22 and npm installed, run these commands from the project root.

```sh
npm ci
npm run dev
```

Open the **Local** URL printed by Vite. The default is [http://localhost:5173](http://localhost:5173), but Vite picks another port if that one is busy. Press `Ctrl+C` to stop the server.

## Explore the album

Use the pencil icon in the upper right to open **Personalise your card**. The panel slides in from the right on desktop and up from the bottom on phones. Choose **English** or **中文** and enter the recipient, sender and message. Clear a field to hide it. Your browser remembers these settings. Choose **Preview** to see the lit card.

1. **Light the tree.** Choose **开启手势** (Enable gestures), then raise one index finger and tap toward the camera. Move your finger sideways to rotate the tree and open your palm to reveal the album. To skip camera access, choose **不用摄像头，直接点亮** (Light without a camera) and drag to rotate. The lights stay on until you reload the page.
2. **Open the album.** Select a glowing light or choose **展开相册** (Open album).
3. **Browse photos.** Drag in any direction to turn the star field. Each print keeps its place in 3D space. Click the highlighted photo near the front to enlarge it. Click another photo to rotate it into view, or use the left and right arrow keys.
4. **Return to the tree.** Press `Esc` to close an enlarged photo, then press it again or choose **收起相册** (Back to the tree).

### Manage your photos

In **Personalise your card**, choose **添加照片** (Add photos) to import one or more images. Your first import hides the samples. You can keep up to 50 personal photos. If you select more than the remaining slots, the app takes the first files in selection order and tells you how many it skipped.

You can import HEIC and HEIF photos alongside JPEGs. If the browser cannot open them directly, the app loads [heic-to](https://github.com/hoppergee/heic-to) on demand and converts them locally. Your original files stay unchanged.

To delete photos, select their thumbnails in **Personalise your card**, choose **删除** (Delete), and confirm. This deletes the selected photos and their notes from this browser. Deleting the last personal photo brings the samples back.

Open an imported photo and choose **写留言** (Write a note) to add an optional caption of up to 80 characters. The trash button removes the photo and its note.

### Send an offline card

After importing photos, choose **Export HTML** in the settings panel or use the download button in the bottom right of the main page. The browser fetches the card template and builds `Merry-Christmas.html` locally. It includes your greeting, the selected language, every photo in your personal album and their notes. Export compresses the photos and thumbnails for sharing and leaves the browser copies unchanged. It leaves out the samples. The template adds about 13 MB to the file, including offline gesture recognition.

Send the HTML file to your recipient. Anyone with a copy can access the embedded photos and notes. Open the saved file in a browser to use the tree and album offline. If camera access is unavailable, choose **Light the tree without a camera**. The exported card has no editing controls and stays unchanged when you edit your album later.

### Optional hand gestures

Choose **开启手势** (Enable gestures) and allow camera access. Use HTTPS or open the site on the same device via `localhost` or `127.0.0.1`. Music starts when you select **开启手势**. The tree plays a rising chime when it opens. Use the music note in the upper right to mute or resume both music and the chime. The app loads the gesture model after permission is granted. Camera frames and gesture data are processed on your device and are never saved or uploaded.

| Gesture | Action |
| --- | --- |
| Raise one index finger and tap toward the camera anywhere in the frame | Light the tree at the start of each visit. |
| Raise only your index finger and move it sideways | Rotate the tree. Move slowly for fine control or flick to let it coast to a stop. |
| Open your palm | Scatter the tree and reveal the album. |
| Move your open hand up, down, left or right | Rotate the album. Return your hand to its starting position to repeat the motion. |
| Pinch your thumb and index finger with the other fingers extended | Open the highlighted print. Release and pinch again to return to the star field. |
| Raise only your index finger while viewing a photo | Tap toward the camera in the left quarter of the frame for the previous photo or the right quarter for the next one. The middle half is inactive. |
| Make a fist in the star field | Close the album and reassemble the tree. |

Keep your palm facing the camera as you move your hand. In the photo viewer, the highlighted arrow shows which side is active. Pull your fingertip back slightly to tap again on the same side. Gestures pause while editing a note or confirming removal. Choose **关闭手势** (Disable gestures) in the upper right to release the camera.

## Build and deploy

Every push to `main` triggers the [GitHub Pages workflow](https://github.com/bbeas/christmas-memory-tree/actions/workflows/pages.yml). It installs dependencies with `npm ci`, runs the production build and publishes only `dist/`. You can also run the workflow manually from the Actions tab.

To preview the production build locally, run the following commands.

```sh
npm run build
npm run preview
```

The build checks TypeScript and writes the static site to `dist/`. Open the preview URL printed by Vite to check the build. To publish, deploy the entire contents of `dist/` to a static host with HTTPS.

**Imported photos stay in your browser.** The app saves JPEG copies up to 2,048 pixels on the longest side and their notes in IndexedDB. They are specific to the browser profile and site origin, including the port. The development and preview servers usually use different ports, so each has its own album. Clearing site data deletes the local copies and notes.

To share a sample album with visitors, put JPEG, PNG, WebP, AVIF or GIF files directly in `public/photos/`. The app lists them in natural filename order at build time. Convert HEIC files to JPEG first. Everything in `public/` is published as-is, including any location metadata in your photos.

## Assets

**墨夜流金** (Midnight Gilt) uses procedural paper grain, muted evergreen particles and champagne highlights on a charcoal background. To restore the other three themes and the palette switcher, remove the `hidden` attribute from the `#theme` button in `index.html`.

The project bundles the [MediaPipe Gesture Recognizer model](https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task) and synthesizes music with the Web Audio API. The backgrounds were generated with ImageGen using the original prompts below.

<details>
<summary>Winter background · public/midnight.jpg</summary>

一幅横向 16:9 满版的复古冬夜手绘插画，用作圣诞回忆相册的整屏背景。像从旧相册里找到的一张 1960 年代北欧圣诞贺卡，安静、亲切、带一点怀旧的孤独感。手绘水粉叠上细腻彩铅，哑光旧纸纤维、干刷边缘和轻微的套色印刷颗粒，看得见画家概括而生动的笔触。画面上方约四分之三是开阔、深邃、偏暗的靛蓝普鲁士蓝夜空，层次柔和，几颗极小而疏落的星点，一点淡淡的蓝紫色云痕。远方天际只有一线灰粉杏色的冬日余晖。下方四分之一是起伏的积雪山坡与层层远山，深松绿色的高大冷杉和几根细裸枝从左右外缘探入，形状不对称。左下角山坡上几栋小小的暗砖红色山间木屋，屋顶覆盖着雪，手画的窗格透出几盏蜂蜜色暖灯，一缕细细的炊烟。右侧远处零星几盏灯，深蓝雪影，少量细小落雪。画面中心从上到下保持大片深蓝、安静、低对比的负空间，尤其正中央百分之五十的区域，留给网页后续叠加的发光粒子树，图片本身不要画出这棵树。所有有趣的细节只在下方两侧，中央地面是暗蓝色的空雪地。整体是印刷精美的老绘本扉页，温柔克制的色彩，扁平而有空间层次。无月亮，无极光，无耀眼亮光，无密集星群，无居中物件，无人物，无装饰圣诞树，无文字，无边框，无水印，无界面。

</details>

<details>
<summary>Green diamond and gold star pattern · public/pine-stars.jpg</summary>

Full-bleed 16:9 wide landscape image of a vintage surface pattern, as if looking straight down at one flat pristine sheet of beautifully printed old Christmas wrapping paper. Background artwork only. Rich dark forest pine green, slightly olive moss undertone, with a wonderfully tactile softly mottled gouache and fine paper grain. A very subtle tone-on-tone repeating harlequin pattern covers the entire paper edge to edge: tall narrow vertically elongated diamonds about 1.65 times as tall as wide, about 17 full diamonds across the width, alternating two EXTREMELY close shades of deep pine green (less than 6% contrast), softly imperfect faded block-printed edges, no linework. Over this, sparsely scatter around 38 TINY elegant muted antique gold eight-pointed north stars, understated little woodcut ink stamps with tapering elongated rays and subtle alternating facets, varying in size from very small pinpricks to a few a little larger (largest star diameter 1.7% of canvas width). An airy, playful, evenly spaced but irregular staggered pattern like a mid-century Scandinavian book endpaper. Keep lots of space between the stars, especially in the middle third, with the green diamond rhythm continuing uninterrupted throughout. Restrained matte ink with a hint of aged brass, no glow, no sparkles around them. The whole image only consists of this dark green patterned paper and the small gold stars. Absolutely flat design with uniform light and color across the page, no folds, shadows, vignette, frame, lettering, watermark, mockup, decorative border, objects, landscape, trees, snow, sky or scenery.

</details>

<details>
<summary>Warm film · public/warm-mist.jpg</summary>

**Base texture**

Wide 16:9 full-bleed image, a minimalist fine art photographic texture composed ONLY of diffuse, completely out-of-focus light and analog film grain. A softly nostalgic, comforting and understated warm neutral palette, like the quietest unfocused frame on a roll of old 35mm film. The base color is muted smoky cocoa taupe with subtle dusty rose undertones, very low saturation, gently darker warm umber especially across the center. A few immense, barely defined overlapping halos of cream, pale apricot and soft muted peach light float into the frame from the outer edges, strongest towards the lower left and upper right. One or two faint dusty blush patches at mid tones. Organic asymmetric composition. The light is very heavily defocused, cloudlike, smooth soft luminous transitions without a discernible outline, no distinct geometric circles or rings. Fine, evenly distributed, clearly visible monochromatic analog film grain gently textures every area including the light. Quiet negative space in the middle third, dark enough for a bright golden foreground added separately later. Nothing is in focus except for the delicate film grain. This is just an abstract optical blur, no recognizable subject, no scenery. Absolutely NO red or crimson, saturated orange, bright yellow, green, metallic effects, gold specks, glitter, individual dust spots, paint splatter, scratches, torn edges, paper texture, stars, streaks, lettering, text, watermark, vignetting or borders.

**Lens highlights**

Edit the FIRST image, the warm cocoa and apricot abstract film texture. Keep the exact wide landscape 16:9 crop, rich even analog film grain and muted low-saturation warm palette. Add a generous scattering of soft luminous bokeh discs like the optical highlights in the SECOND reference. Use that reference only for the shape, density, translucency and grouping of its out-of-focus light circles. Do not include the poster, its colors, letters, rules, graphics or borders. Layer roughly 35–50 delicate, softly edged, almost circular vintage lens-aperture discs of light across the existing warm haze. Vary the size between 2% and 9% of image width. Some slightly faceted rounded edges, some more defocused. A few beautiful luminous cream and pale honey highlights, others translucent blush, peach and faint warm neutral afterimages, with film grain running right through the light. Group more towards the upper right and lower left, a loose trail along the sides, a few softly overlapping in groups of two or three, and some very faint discs in the darker areas. Avoid a symmetrical frame. Keep the central third relatively dark and quiet for a foreground element that will be placed over the image later. No hard rings, glitter, specks, speckles, star shapes, bright pinpoints, flares, light streaks, saturated red, scenery, objects, tree, text, layout or watermark. A full bleed photographic background texture only.

**Final palette and texture**

Create one wide landscape 16:9 full bleed wallpaper. Repaint the first bokeh texture in the hand-sprayed graphic style of the second reference. Take your entire COLOR palette from ONLY THE UPPER HALF of the second reference: warm vanilla and butter yellow, golden apricot, soft tangerine, melon peach, a touch of warm pink and vermilion coral. Omit the cool hues of the lower half entirely. Replace the brown monochrome of the first image with this varied sunny palette. Borrow the organic feathered overlapping color fields and the beautiful visible granular aerosol pigment of the whole second image. Fuse those expressive asymmetrical gradients with the many translucent overlapping circular photographic bokeh lights of the first image, dozens of them in small and medium sizes with varying softness, especially at the sides. Let big elongated pools of powdery warm ivory light wash into the yellow on the left and coral at upper right, amber peach and dusty orange towards the bottom. Keep a quieter midtone burnt apricot and terracotta area at the center with fewer light discs so a separately rendered tree will be readable there, without any obvious shape or frame. Rich analog 35mm film grain evenly covering the image. Visually airy, tactile and playful, like a vintage experimental art print. No recognizable subject, trees, leaves, flowers, sparkles, confetti or scenery. No dark red or brown. No lettering, no text, no typography, no watermark, no split screen, no layout, no line through the middle and no border.

</details>
