# Luminous Memories

在蓝调雪林中旋转圣诞树，展开树上的暖光，转动环形相册查看拍立得照片。项目名为 `christmas-memory-tree`，使用 TypeScript、Three.js、MediaPipe 和 Vite。

## 运行

使用 Node.js 20 或 22。在项目目录首次安装依赖并启动开发服务。

```sh
npm ci
npm run dev
```

构建和预览时运行以下命令。

```sh
npm run build
npm run preview
```

在浏览器中打开终端打印的网址。发布时把 `dist/` 的完整内容放到 HTTPS 静态站点。摄像头需要通过 HTTPS 或本机 localhost、127.0.0.1 访问并获得授权。

## 使用

- 点击右上角的添加照片按钮，支持多选。第一张个人照片会隐藏九张示例，移除所有个人照片后示例会重新出现。所有照片共用一个环形轨道，可连续循环浏览。
- 拖动背景旋转圣诞树。点击某盏亮灯或「展开回忆」进入相册，拖动或点击侧边照片将它转到前方，再点击正前方的照片放大。查看个人照片时可选填留言。左右方向键切换照片，Esc 退出。
- 开启手势后，在圣诞树收拢时只竖起食指，左右移动即可转树。慢移可微调角度，快速滑动后树会沿滑动方向减速至停止，反向滑动可直接换向。张开手掌展开回忆，在环形相册中握拳收起。用鼠标、触屏或键盘浏览照片，查看大图时暂停手势控制。
- 点击「关闭手势」释放摄像头。视频在设备上处理，手势模块与模型仅在授权后加载。
- 导入的照片会转为最长边 2048 像素以内的 JPEG，连同留言一起保存在当前浏览器的 IndexedDB。它们仅在同一浏览器配置和同一网址来源（包括端口）下可见。清除网站数据也会清除这些副本。部署项目只会包含预设照片。
- 若要让访客看到指定的九张照片，可将 `public/photos/1.jpg` 至 `9.jpg` 替换为相应的 JPEG 再构建。

## 素材

手势模型来自 [MediaPipe Gesture Recognizer](https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task)。音乐通过 Web Audio API 合成。

背景和示例图由内置 ImageGen 生成，以下为原始提示词。

<details>
<summary>冬夜背景 · public/midnight.jpg</summary>

Generate a seamless full bleed wide 16:9 landscape, background artwork for an interactive winter Christmas storybook. Premium hand painted mid-century European children's book endpaper illustration, rich matte gouache velvety ink and fine visible grain of risograph print on paper. Very simple, elegant, atmospheric and graphic. A tranquil Nordic winter forest clearing at BLUE HOUR, an enormous empty moonlit deep petrol blue sky gently gradating to dusty muted lighter mist blue on the horizon, dark midnight navy across the top. At bottom a few overlapping misty distant rolling hills of tiny ink blue fir silhouettes. Horizontal snowy ground at about 79 percent of canvas height, a gently curving open glade of dusky moonlit muted slate blue snow darkening to inky blue at bottom of canvas, a few barely visible sketchy grasses. Left and right edges framed by layered triangular fir trees in very dark pine green and teal painted in bold layered scalloped branches and small loose directional green dry brush strokes, tallest on far edges rising halfway up canvas. Central 53% of the composition completely open, clear empty over the distant blue fog, for a tree that will be added later. Only a few scattered tiny ivory snow dots in the sky like flecks of pale paint. Gentle dark vignette. Muted, subdued dark tones. No central tree, no subject, no moon, no star shapes, no streaks, no people, no buildings, no mountains, no words, no lettering, no watermarks, no frame.

</details>

<details>
<summary>九张示例 · public/photos/</summary>

Create a square photographic contact sheet texture atlas, exactly 3 by 3 square photographs in perfectly even rows and columns, completely flush edge to edge, zero spacing, zero borders, no frames, no text. Nine gorgeous happy evocative analog snapshots, a young couple and friends travelling to the Alps at Christmas. Rich saturated natural colors, realistic candid warm 35mm film photography, photorealistic and intimate. Each photo has one large clear centered subject and different colors. Top row: 1) back view of a couple cuddling shoulder to shoulder wearing cream and red sweaters overlooking a snowy mountain at peach sunset; 2) close up a happy golden retriever red scarf playing in the snow, 3) glowing cute Swiss chalet windows in snowy forest at blue hour. Middle row: 4) two beautiful adult East Asian female best friends laughing in knit hats red and ivory under Christmas market lights close-up, 5) cozy lit Christmas tree with red baubles and gifts by a fireplace, 6) turquoise alpine lake snowy mountain in bright light. Bottom row: 7) a happy snowman with carrot nose red knit beanie snowy forest, 8) close up pair of hands in wool gloves holding a red mug of hot cocoa with marshmallows, 9) an adorable smiling young adult Asian couple sharing a tender moment in profile in Paris at golden hour with the Eiffel Tower in background. No writing or gutters.

</details>
