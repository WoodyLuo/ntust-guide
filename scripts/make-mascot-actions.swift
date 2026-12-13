import Foundation
import ImageIO
import UniformTypeIdentifiers
import CoreGraphics

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let assets = root.appendingPathComponent("assets", isDirectory: true)
let colorSpace = CGColorSpaceCreateDeviceRGB()
let bitmapInfo = CGBitmapInfo.byteOrder32Big.rawValue | CGImageAlphaInfo.premultipliedLast.rawValue
let canvasSize = CGSize(width: 420, height: 600)

func readImage(_ name: String) -> CGImage {
    let url = assets.appendingPathComponent(name)
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        fatalError("Could not read \(url.path)")
    }
    return image
}

func cropCells(_ sheet: CGImage) -> [CGImage] {
    let midX = sheet.width / 2
    let midY = sheet.height / 2
    let bounds = [
        CGRect(x: 0, y: 0, width: CGFloat(midX), height: CGFloat(midY)),
        CGRect(x: CGFloat(midX), y: 0, width: CGFloat(sheet.width - midX), height: CGFloat(midY)),
        CGRect(x: 0, y: CGFloat(midY), width: CGFloat(midX), height: CGFloat(sheet.height - midY)),
        CGRect(x: CGFloat(midX), y: CGFloat(midY), width: CGFloat(sheet.width - midX), height: CGFloat(sheet.height - midY)),
    ]
    return bounds.compactMap { sheet.cropping(to: $0) }
}

func trimTransparentBounds(_ image: CGImage) -> CGImage {
    guard let context = CGContext(data: nil, width: image.width, height: image.height,
                                  bitsPerComponent: 8, bytesPerRow: image.width * 4,
                                  space: colorSpace, bitmapInfo: bitmapInfo),
          let pixels = context.data?.assumingMemoryBound(to: UInt8.self) else {
        return image
    }
    context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
    var minX = image.width
    var minY = image.height
    var maxX = 0
    var maxY = 0
    for y in 0..<image.height {
        for x in 0..<image.width where pixels[(y * image.width + x) * 4 + 3] > 12 {
            minX = min(minX, x)
            minY = min(minY, y)
            maxX = max(maxX, x)
            maxY = max(maxY, y)
        }
    }
    guard maxX >= minX, maxY >= minY else { return image }
    let padding = 8
    let x = max(0, minX - padding)
    let y = max(0, minY - padding)
    let right = min(image.width, maxX + padding + 1)
    let bottom = min(image.height, maxY + padding + 1)
    return image.cropping(to: CGRect(x: x, y: y, width: right - x, height: bottom - y)) ?? image
}

func removeSoftTint(_ image: CGImage) -> CGImage {
    guard let context = CGContext(data: nil, width: image.width, height: image.height,
                                  bitsPerComponent: 8, bytesPerRow: image.width * 4,
                                  space: colorSpace, bitmapInfo: bitmapInfo),
          let pixels = context.data?.assumingMemoryBound(to: UInt8.self) else {
        return image
    }
    context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
    for index in 0..<(image.width * image.height) {
        let offset = index * 4
        let alpha = pixels[offset + 3]
        let hasColor = pixels[offset] > 35 || pixels[offset + 1] > 35 || pixels[offset + 2] > 35
        if alpha < 220 && hasColor {
            pixels[offset] = 0
            pixels[offset + 1] = 0
            pixels[offset + 2] = 0
            pixels[offset + 3] = 0
        }
    }
    return context.makeImage() ?? image
}

func renderPose(_ source: CGImage, cleanSoftTint: Bool = false, scale: CGFloat? = nil, baseline: CGFloat? = nil) -> CGImage {
    guard let context = CGContext(data: nil, width: Int(canvasSize.width), height: Int(canvasSize.height),
                                  bitsPerComponent: 8, bytesPerRow: Int(canvasSize.width) * 4,
                                  space: colorSpace, bitmapInfo: bitmapInfo) else {
        fatalError("Could not create pose canvas")
    }
    context.clear(CGRect(origin: .zero, size: canvasSize))
    let cleaned = cleanSoftTint ? removeSoftTint(source) : source
    let image = trimTransparentBounds(cleaned)
    let poseScale = scale ?? min((canvasSize.width - 48) / CGFloat(image.width), (canvasSize.height - 64) / CGFloat(image.height))
    let width = CGFloat(image.width) * poseScale
    let height = CGFloat(image.height) * poseScale
    let y = baseline.map { $0 - height } ?? (canvasSize.height - height) / 2
    context.draw(image, in: CGRect(x: (canvasSize.width - width) / 2,
                                   y: y,
                                   width: width, height: height))
    guard let result = context.makeImage() else { fatalError("Could not render walking pose") }
    return result
}

func addGIF(_ frames: [CGImage], delays: [Double], to filename: String) {
    let url = assets.appendingPathComponent(filename)
    guard let destination = CGImageDestinationCreateWithURL(url as CFURL, UTType.gif.identifier as CFString, frames.count, nil) else {
        fatalError("Could not create \(url.path)")
    }
    CGImageDestinationSetProperties(destination, [
        kCGImagePropertyGIFDictionary as String: [kCGImagePropertyGIFLoopCount as String: 0]
    ] as CFDictionary)
    for (index, frame) in frames.enumerated() {
        let delay = delays[index]
        let properties: [String: Any] = [
            kCGImagePropertyGIFDictionary as String: [
                kCGImagePropertyGIFDelayTime as String: delay,
                kCGImagePropertyGIFUnclampedDelayTime as String: delay,
            ]
        ]
        CGImageDestinationAddImage(destination, frame, properties as CFDictionary)
    }
    guard CGImageDestinationFinalize(destination) else { fatalError("Could not finish \(url.path)") }
}

func addWalkingGIFs(mascot: String) {
    let sheet = readImage("\(mascot)-walk-poses-sheet.png")
    let poseSources = cropCells(sheet).map { trimTransparentBounds($0) }
    guard poseSources.count == 4 else { fatalError("Expected four poses for \(mascot)") }

    // Give every pose one shared scale and foot line so the character does not
    // pulse in size or bounce vertically as the GIF advances.
    let referenceWidth = CGFloat(poseSources.map(\.width).max() ?? 1)
    let referenceHeight = CGFloat(poseSources.map(\.height).max() ?? 1)
    let sharedScale = min((canvasSize.width - 48) / referenceWidth,
                          (canvasSize.height - 96) / referenceHeight)
    let footLine = canvasSize.height - 32
    let poses = poseSources.map { renderPose($0, scale: sharedScale, baseline: footLine) }

    // Keep the additional in-between pose, but size it to the same visible
    // height as the pose sheet and align its feet to the same baseline.
    let midStepSource = trimTransparentBounds(removeSoftTint(readImage("\(mascot)-walk-midstep.png")))
    let targetHeight = referenceHeight * sharedScale
    let midStepScale = targetHeight / CGFloat(midStepSource.height)
    let midStep = renderPose(midStepSource, scale: midStepScale, baseline: footLine)

    let cycle = [poses[0], poses[1], midStep, poses[2], poses[3]]
    let walkCycle = cycle + cycle
    addGIF(walkCycle, delays: Array(repeating: 0.1875, count: walkCycle.count), to: "\(mascot)-walk.gif")
    addGIF(walkCycle, delays: Array(repeating: 0.09375, count: walkCycle.count), to: "\(mascot)-walk-brisk.gif")
}

func dominantFaceColor(_ image: CGImage, viewRect: CGRect) -> CGColor {
    guard let context = CGContext(data: nil, width: image.width, height: image.height,
                                  bitsPerComponent: 8, bytesPerRow: image.width * 4,
                                  space: colorSpace, bitmapInfo: bitmapInfo),
          let pixels = context.data?.assumingMemoryBound(to: UInt8.self) else {
        return CGColor(red: 1, green: 1, blue: 1, alpha: 1)
    }
    context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
    var counts: [UInt32: Int] = [:]
    let left = max(0, Int(viewRect.minX))
    let right = min(image.width, Int(viewRect.maxX))
    let top = max(0, Int(viewRect.minY))
    let bottom = min(image.height, Int(viewRect.maxY))
    for viewY in top..<bottom {
        let row = image.height - 1 - viewY
        for x in left..<right {
            let offset = (row * image.width + x) * 4
            let r = pixels[offset]
            let g = pixels[offset + 1]
            let b = pixels[offset + 2]
            let alpha = pixels[offset + 3]
            let brightness = Int(r) + Int(g) + Int(b)
            guard alpha > 220, brightness > 330 else { continue }
            let key = (UInt32(r) << 16) | (UInt32(g) << 8) | UInt32(b)
            counts[key, default: 0] += 1
        }
    }
    guard let best = counts.max(by: { $0.value < $1.value })?.key else {
        return CGColor(red: 1, green: 1, blue: 1, alpha: 1)
    }
    return CGColor(red: CGFloat((best >> 16) & 255) / 255,
                   green: CGFloat((best >> 8) & 255) / 255,
                   blue: CGFloat(best & 255) / 255,
                   alpha: 1)
}

func drawMouth(_ context: CGContext, mascot: String, level: Int) {
    context.setLineWidth(1.5)
    context.setStrokeColor(CGColor(red: 0.12, green: 0.09, blue: 0.08, alpha: 1))
    if mascot == "benjamin" {
        let mouth = level == 1 ? CGRect(x: 249, y: 235, width: 23, height: 17) : CGRect(x: 246, y: 232, width: 29, height: 22)
        context.setFillColor(CGColor(red: 0.11, green: 0.08, blue: 0.08, alpha: 1))
        context.fillEllipse(in: mouth)
        context.setFillColor(CGColor(red: 0.83, green: 0.28, blue: 0.19, alpha: 1))
        context.fillEllipse(in: level == 1 ? CGRect(x: 252, y: 240, width: 17, height: 9) : CGRect(x: 251, y: 240, width: 19, height: 11))
        context.setFillColor(CGColor(red: 1, green: 0.96, blue: 0.84, alpha: 1))
        context.fill(CGRect(x: 252, y: level == 1 ? 237 : 234, width: level == 1 ? 17 : 19, height: 3))
    } else {
        // Clear the closed lower bill, then redraw the two halves with a real gap between them.
        context.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
        context.fillEllipse(in: CGRect(x: 168, y: 240, width: 45, height: 21))

        let opening = CGMutablePath()
        let lowerBill = CGMutablePath()
        if level == 1 {
            opening.move(to: CGPoint(x: 164, y: 239))
            opening.addQuadCurve(to: CGPoint(x: 217, y: 239), control: CGPoint(x: 191, y: 247))
            opening.addQuadCurve(to: CGPoint(x: 191, y: 249), control: CGPoint(x: 213, y: 247))
            opening.addQuadCurve(to: CGPoint(x: 164, y: 239), control: CGPoint(x: 170, y: 247))
            lowerBill.move(to: CGPoint(x: 166, y: 246))
            lowerBill.addQuadCurve(to: CGPoint(x: 215, y: 246), control: CGPoint(x: 191, y: 253))
            lowerBill.addQuadCurve(to: CGPoint(x: 191, y: 260), control: CGPoint(x: 212, y: 258))
            lowerBill.addQuadCurve(to: CGPoint(x: 166, y: 246), control: CGPoint(x: 171, y: 258))
        } else {
            opening.move(to: CGPoint(x: 161, y: 238))
            opening.addQuadCurve(to: CGPoint(x: 220, y: 238), control: CGPoint(x: 191, y: 248))
            opening.addQuadCurve(to: CGPoint(x: 191, y: 253), control: CGPoint(x: 216, y: 251))
            opening.addQuadCurve(to: CGPoint(x: 161, y: 238), control: CGPoint(x: 167, y: 251))
            lowerBill.move(to: CGPoint(x: 163, y: 249))
            lowerBill.addQuadCurve(to: CGPoint(x: 219, y: 249), control: CGPoint(x: 191, y: 257))
            lowerBill.addQuadCurve(to: CGPoint(x: 191, y: 264), control: CGPoint(x: 215, y: 262))
            lowerBill.addQuadCurve(to: CGPoint(x: 163, y: 249), control: CGPoint(x: 169, y: 262))
        }

        context.setFillColor(CGColor(red: 0.12, green: 0.08, blue: 0.07, alpha: 1))
        context.addPath(opening)
        context.fillPath()
        if level == 2 {
            let tongue = CGMutablePath()
            tongue.move(to: CGPoint(x: 177, y: 246))
            tongue.addQuadCurve(to: CGPoint(x: 205, y: 246), control: CGPoint(x: 191, y: 252))
            tongue.addQuadCurve(to: CGPoint(x: 191, y: 251), control: CGPoint(x: 202, y: 251))
            tongue.addQuadCurve(to: CGPoint(x: 177, y: 246), control: CGPoint(x: 181, y: 251))
            context.setFillColor(CGColor(red: 0.86, green: 0.33, blue: 0.2, alpha: 1))
            context.addPath(tongue)
            context.fillPath()
        }

        context.setFillColor(CGColor(red: 0.98, green: 0.73, blue: 0.05, alpha: 1))
        context.setStrokeColor(CGColor(red: 0.12, green: 0.09, blue: 0.08, alpha: 1))
        context.setLineWidth(3)
        context.addPath(lowerBill)
        context.drawPath(using: .fillStroke)
    }
}

func drawBlink(_ context: CGContext, mascot: String, eyeColor: CGColor) {
    let eyes: [(CGFloat, CGFloat)] = mascot == "benjamin" ? [(225, 176), (296, 176)] : [(160, 197), (214, 197)]
    context.setFillColor(eyeColor)
    context.setStrokeColor(CGColor(red: 0.12, green: 0.09, blue: 0.08, alpha: 1))
    context.setLineWidth(3.2)
    context.setLineCap(.round)
    context.setLineJoin(.round)
    for (cx, cy) in eyes {
        context.fillEllipse(in: CGRect(x: cx - 8, y: cy - 8, width: 16, height: 16))
        let lid = CGMutablePath()
        lid.move(to: CGPoint(x: cx - 7, y: cy + 1))
        lid.addQuadCurve(to: CGPoint(x: cx + 7, y: cy + 1), control: CGPoint(x: cx, y: cy - 6))
        context.addPath(lid)
        context.strokePath()
    }
}

func makeTalkingFrame(base: CGImage, mascot: String, mouthLevel: Int, blink: Bool) -> CGImage {
    guard let context = CGContext(data: nil, width: base.width, height: base.height,
                                  bitsPerComponent: 8, bytesPerRow: base.width * 4,
                                  space: colorSpace, bitmapInfo: bitmapInfo) else {
        fatalError("Could not create talking frame for \(mascot)")
    }
    context.draw(base, in: CGRect(x: 0, y: 0, width: base.width, height: base.height))
    context.saveGState()
    context.translateBy(x: 0, y: CGFloat(base.height))
    context.scaleBy(x: 1, y: -1)
    if mouthLevel > 0 { drawMouth(context, mascot: mascot, level: mouthLevel) }
    if blink {
        let faceArea = mascot == "benjamin"
            ? CGRect(x: 211, y: 164, width: 30, height: 26)
            : CGRect(x: 148, y: 185, width: 27, height: 25)
        drawBlink(context, mascot: mascot, eyeColor: dominantFaceColor(base, viewRect: faceArea))
    }
    context.restoreGState()
    guard let frame = context.makeImage() else { fatalError("Could not render talking frame") }
    return frame
}

func addTalkingGIF(mascot: String) {
    let base = readImage("\(mascot)-guide.png")
    var states: [(Int, Bool)] = [(0, false)]
    var delays: [Double] = [0.175]
    for cycle in 0..<4 {
        states.append((1, false))
        delays.append(0.06875)
        states.append((2, false))
        delays.append(0.06875)
        if cycle < 3 {
            states.append((1, false))
            delays.append(0.075)
            states.append((0, false))
            delays.append(0.075)
        }
    }
    states.append((0, true))
    delays.append(0.1125)
    states.append((0, false))
    delays.append(0.1875)
    let frames = states.map { makeTalkingFrame(base: base, mascot: mascot, mouthLevel: $0.0, blink: $0.1) }
    addGIF(frames, delays: delays, to: "\(mascot)-talk.gif")
}

for mascot in ["benjamin", "rossie"] {
    addWalkingGIFs(mascot: mascot)
    addTalkingGIF(mascot: mascot)
}

print("Created walk, brisk-walk, and four-beat talking GIFs for both mascots.")
