import Foundation
import ImageIO
import UniformTypeIdentifiers
import CoreGraphics

let projectRoot = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let sourceURL = projectRoot.appendingPathComponent("NTUST_TigerDuck05.jpg")
let assetDirectory = projectRoot.appendingPathComponent("assets", isDirectory: true)

guard let source = CGImageSourceCreateWithURL(sourceURL as CFURL, nil),
      let sheet = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
    fatalError("Could not read NTUST_TigerDuck05.jpg")
}

func makeSticker(crop: CGRect, canvas: CGSize, outputName: String) throws {
    guard let cropped = sheet.cropping(to: crop) else {
        fatalError("Could not crop \(outputName)")
    }

    let width = cropped.width
    let height = cropped.height
    let bytesPerRow = width * 4
    let colorSpace = CGColorSpaceCreateDeviceRGB()
    let bitmapInfo = CGBitmapInfo.byteOrder32Big.rawValue | CGImageAlphaInfo.premultipliedLast.rawValue
    guard let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8,
                                  bytesPerRow: bytesPerRow, space: colorSpace,
                                  bitmapInfo: bitmapInfo),
          let pixels = context.data?.assumingMemoryBound(to: UInt8.self) else {
        fatalError("Could not create pixel buffer for \(outputName)")
    }
    context.draw(cropped, in: CGRect(x: 0, y: 0, width: width, height: height))

    // Make only the white background connected to the crop edge transparent.
    // Enclosed white areas in the mascots (eyes and clothing) stay intact.
    let count = width * height
    var visited = [UInt8](repeating: 0, count: count)
    var queue: [Int] = []
    queue.reserveCapacity(count / 3)

    func isBackground(_ index: Int) -> Bool {
        let offset = index * 4
        return pixels[offset] > 232 && pixels[offset + 1] > 232 && pixels[offset + 2] > 232
    }

    func enqueue(_ x: Int, _ y: Int) {
        guard x >= 0, x < width, y >= 0, y < height else { return }
        let index = y * width + x
        guard visited[index] == 0, isBackground(index) else { return }
        visited[index] = 1
        queue.append(index)
    }

    for x in 0..<width {
        enqueue(x, 0)
        enqueue(x, height - 1)
    }
    for y in 0..<height {
        enqueue(0, y)
        enqueue(width - 1, y)
    }

    var cursor = 0
    while cursor < queue.count {
        let index = queue[cursor]
        cursor += 1
        let x = index % width
        let y = index / width
        let offset = index * 4
        pixels[offset] = 0
        pixels[offset + 1] = 0
        pixels[offset + 2] = 0
        pixels[offset + 3] = 0
        enqueue(x - 1, y)
        enqueue(x + 1, y)
        enqueue(x, y - 1)
        enqueue(x, y + 1)
    }

    // The source sheet has a small teal wordmark beside Benjamin's ear.
    // Remove that corner of the sheet after the white background flood fill.
    for y in 0..<height {
        for x in 0..<width {
            let sourceX = Int(crop.minX) + x
            let sourceY = Int(crop.minY) + y
            let offset = (y * width + x) * 4
            let isWordmarkCorner = sourceX < 400 && sourceY < 225
            if isWordmarkCorner {
                pixels[offset] = 0
                pixels[offset + 1] = 0
                pixels[offset + 2] = 0
                pixels[offset + 3] = 0
            }
        }
    }

    guard let provider = CGDataProvider(data: Data(bytes: pixels, count: bytesPerRow * height) as CFData),
          let sticker = CGImage(width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 32,
                                bytesPerRow: bytesPerRow, space: colorSpace,
                                bitmapInfo: CGBitmapInfo(rawValue: bitmapInfo), provider: provider,
                                decode: nil, shouldInterpolate: true, intent: .defaultIntent) else {
        fatalError("Could not create transparent sticker for \(outputName)")
    }

    let canvasWidth = Int(canvas.width)
    let canvasHeight = Int(canvas.height)
    let fitScale = min((canvas.width - 36) / CGFloat(width), (canvas.height - 40) / CGFloat(height))
    let drawWidth = CGFloat(width) * fitScale
    let drawHeight = CGFloat(height) * fitScale
    let baseX = (canvas.width - drawWidth) / 2
    let baseY = (canvas.height - drawHeight) / 2
    let delays: [CGFloat] = [0.18, 0.14, 0.14, 0.18, 0.14, 0.14]
    let offsets: [CGFloat] = [0, 4, 9, 5, 0, -3]
    var stillFrame: CGImage?

    let outputURL = assetDirectory.appendingPathComponent(outputName)
    guard let destination = CGImageDestinationCreateWithURL(outputURL as CFURL, UTType.gif.identifier as CFString, delays.count, nil) else {
        fatalError("Could not create GIF at \(outputURL.path)")
    }

    CGImageDestinationSetProperties(destination, [
        kCGImagePropertyGIFDictionary as String: [kCGImagePropertyGIFLoopCount as String: 0]
    ] as CFDictionary)

    for frameIndex in delays.indices {
        guard let frameContext = CGContext(data: nil, width: canvasWidth, height: canvasHeight,
                                           bitsPerComponent: 8, bytesPerRow: canvasWidth * 4,
                                           space: colorSpace, bitmapInfo: bitmapInfo) else {
            fatalError("Could not create animation frame for \(outputName)")
        }
        frameContext.clear(CGRect(x: 0, y: 0, width: canvasWidth, height: canvasHeight))
        let frameRect = CGRect(x: baseX, y: baseY + offsets[frameIndex], width: drawWidth, height: drawHeight)
        frameContext.draw(sticker, in: frameRect)
        guard let frame = frameContext.makeImage() else {
            fatalError("Could not render frame for \(outputName)")
        }
        if frameIndex == 0 { stillFrame = frame }
        let frameProperties: [String: Any] = [
            kCGImagePropertyGIFDictionary as String: [
                kCGImagePropertyGIFDelayTime as String: delays[frameIndex],
                kCGImagePropertyGIFUnclampedDelayTime as String: delays[frameIndex]
            ]
        ]
        CGImageDestinationAddImage(destination, frame, frameProperties as CFDictionary)
    }

    guard CGImageDestinationFinalize(destination) else {
        fatalError("Could not finish GIF at \(outputURL.path)")
    }

    let stillURL = outputURL.deletingPathExtension().appendingPathExtension("png")
    guard let stillFrame,
          let stillDestination = CGImageDestinationCreateWithURL(stillURL as CFURL, UTType.png.identifier as CFString, 1, nil) else {
        fatalError("Could not create reduced-motion PNG at \(stillURL.path)")
    }
    CGImageDestinationAddImage(stillDestination, stillFrame, nil)
    guard CGImageDestinationFinalize(stillDestination) else {
        fatalError("Could not finish reduced-motion PNG at \(stillURL.path)")
    }
}

try makeSticker(crop: CGRect(x: 140, y: 155, width: 775, height: 965),
                canvas: CGSize(width: 420, height: 600), outputName: "benjamin-guide.gif")
try makeSticker(crop: CGRect(x: 1190, y: 455, width: 380, height: 650),
                canvas: CGSize(width: 420, height: 600), outputName: "rossie-guide.gif")

print("Created animated mascot GIFs in assets/")
