<p align="center">
  <img src="public/photos.svg" width="180" alt="">
</p>

# PixelPress — Local WebP Converter

Convert a folder of images to WebP, compare file sizes, and download the results as a ZIP. PixelPress runs on your computer and works offline after installation. Your original files stay untouched.

**Supported inputs** include PNG, JPG/JPEG, GIF, TIFF, SVG, AVIF, and WebP. The converter keeps the original resolution and supports transparency.

## Quick start

Install [Node.js](https://nodejs.org/) with npm. Node.js 24 is recommended and was used for testing. The minimum version is 20.9.0.

Clone this repository or download and extract it from GitHub. Open a terminal in the folder containing `package.json` and run these commands.

```sh
npm ci
npm start
```

Open the **`http://127.0.0.1:…` address printed in the terminal**. The port can change each time you start the app. Keep the terminal open while converting, then press **Ctrl+C** to stop the server.

For future sessions, just run `npm start`.

### Windows shortcut

With Node.js installed, double-click **[Start Converter.cmd](Start%20Converter.cmd)** in File Explorer. The launcher installs dependencies if the `node_modules` folder is missing, starts the server, and opens your default browser. The first installation requires internet access.

## Convert a batch

1. Drag files onto the page, choose **Add images**, or use **Add folder** to include images from subfolders.
2. Choose **Lossless** or **Optimized**. The setting applies to the entire queue.
3. Click **Convert to WebP**. The queue shows progress, individual file sizes, and the total size change. If one file fails, the others continue.
4. Download individual WebP files or choose **Download ZIP** to save all successful conversions in `PixelPress.zip`.

The ZIP puts all images in one folder. Duplicate names get numbered automatically, so `logo.png` and `logo.jpg` become `logo.webp` and `logo-2.webp`.

> Download the results you want to keep before refreshing the page, clearing the queue, running another conversion, or stopping the server.

## Choose a compression mode

| Mode | Good starting point for | How it works |
| --- | --- | --- |
| **Lossless** (default) | Screenshots, logos, icons, and graphics with sharp text | Encodes the rendered pixels without additional lossy compression. |
| **Optimized** | Photos and large website banners | Uses lossy compression with a quality slider from 1 to 100. Start at 90 and inspect the result at full size. |

**Lossless WebP can be larger than the original**, especially for an already compressed JPEG. Check the size change before replacing an asset. If the original is smaller and quality is critical, keep it. Optimized at 100 still uses the lossy encoder.

Conversion applies orientation to still images and strips metadata. SVGs become raster images. Keep the source files if you need editable vectors, original metadata, or higher bit depth.

## Privacy and storage

The browser sends images to a Node.js server listening only on `127.0.0.1` on your computer. Conversion, fonts, and icons all run locally. No account or external conversion service is required.

The server stores generated files in a `pixelpress-*` folder in the system temporary directory. Clearing the queue removes the corresponding outputs. The server also checks hourly for files older than 24 hours and removes its temporary folder on normal shutdown.

## Limits and troubleshooting

| Issue | What to check |
| --- | --- |
| An image fails to convert | Each input must be at most 256 MiB and 100 million pixels. WebP allows up to 16,383 pixels per side. |
| An animation or document fails | Animated GIF and WebP are supported. Animated PNG and multi-page TIFF are unsupported. |
| A large batch runs slowly | The browser processes two files at a time. Very large images and ZIP downloads can use significant memory. Try smaller batches if needed. |
| The browser cannot connect | Check that the server is running and open the exact address from the current terminal session. |
| The image encoder fails to load | Check `node --version` and run `npm ci` on the target machine. The encoder uses platform-specific dependencies. |

## Development

PixelPress uses [Express](https://expressjs.com/) and [Multer](https://github.com/expressjs/multer) for local requests, [Sharp](https://sharp.pixelplumbing.com/) for conversion, and [yazl](https://github.com/thejoshwolfe/yazl) for ZIP creation. The browser interface uses plain HTML, CSS, and JavaScript with no build step.

| Path | Purpose |
| --- | --- |
| [server.js](server.js) | Local server, conversion, downloads, and temporary file cleanup |
| [public/](public/) | Interface, queue management, and image assets |
| [test.js](test.js) | Integration test using generated images |

Run `npm run dev` to start the same server as `npm start`. Refresh the browser after editing frontend files and restart the server after editing `server.js`.

### Tests

```sh
npm test
```

The integration test generates **92 images** across six formats, compares decoded pixels before and after lossless conversion, and checks that the ZIP contains 92 entries. It also checks invalid input and optimized SVG conversion. No personal images are needed.

### Contributing

Issues and pull requests are welcome. For a conversion bug, include your operating system, Node.js version, input format, dimensions, compression mode, and a reproducible sample you can share publicly. Run `npm test` before submitting a change and include a regression test for bug fixes where practical.

## License

PixelPress uses the [ISC license](https://spdx.org/licenses/ISC.html), as declared in [package.json](package.json).
