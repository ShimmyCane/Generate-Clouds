// TEMPORARY: a launch check for the simulator. Removed before this branch is merged.
import UIKit
import WebKit

@MainActor
enum Smoke {
    static let began = Date()
    static func say(_ text: String) { print("SMOKE: [\(Int(Date().timeIntervalSince(began)))s] \(text)"); fflush(stdout) }

    static func start(_ controller: UIViewController, _ web: WKWebView) {
        Task { @MainActor in
            await run(controller, web)
            say("END")
            exit(0)
        }
    }

    static func js(_ web: WKWebView, _ body: String) async -> String {
        do {
            let result = try await web.callAsyncJavaScript(body, arguments: [:], in: nil, contentWorld: .page)
            return String(describing: result ?? "nil")
        } catch { return "ERROR \(error)" }
    }

    static func pause(_ seconds: Double) async { try? await Task.sleep(nanoseconds: UInt64(seconds * 1e9)) }

    static func wait(_ web: WKWebView, _ label: String, _ condition: String, seconds: Int) async {
        let start = Date()
        while Date().timeIntervalSince(start) < Double(seconds) {
            if await js(web, "return !!(\(condition))") == "1" {
                say("\(label) after \(Int(Date().timeIntervalSince(start))) s")
                return
            }
            await pause(2)
        }
        say("\(label): NOT within \(seconds) s")
    }

    static func run(_ controller: UIViewController, _ web: WKWebView) async {
        await pause(2)
        say("page " + (await js(web, "return location.protocol + ' secure=' + window.isSecureContext + ' ' + navigator.userAgent")))
        await wait(web, "first picture", "window.GC && GC.debug && GC.debug().frames >= 1", seconds: 120)
        await wait(web, "full picture", "GC.debug().full", seconds: 180)
        say("clouds " + (await js(web, """
            var d = GC.debug(), c = document.createElement('canvas');
            return JSON.stringify({ version: GC.VERSION, ok: d.ok, full: d.full, source: d.source, frameMs: d.frameMs, errors: GC.errors,
              inner: [innerWidth, innerHeight], topButtons: getComputedStyle(document.querySelector('.top')).top, webgl2: !!c.getContext('webgl2'),
              orientation: typeof DeviceOrientationEvent, ask: typeof (window.DeviceOrientationEvent || {}).requestPermission,
              wakeLock: 'wakeLock' in navigator, videoEncoder: typeof VideoEncoder });
            """)))
        await pause(20)
        say("SHOOT clouds")
        await pause(10)
        say("settings " + (await js(web, """
            document.getElementById('gear').click();
            await new Promise(function (r) { setTimeout(r, 1500); });
            var b = document.getElementById('closeDrawer').getBoundingClientRect();
            return JSON.stringify({ closeTop: b.top, closeBottom: b.bottom, savedWhere: GC.savedWhere });
            """)))
        say("SHOOT settings")
        await pause(10)
        _ = await js(web, "document.getElementById('closeDrawer').click(); return 'closed';")
        say("location " + (await js(web, """
            return await new Promise(function (done) {
              navigator.geolocation.getCurrentPosition(function (p) { done('ok ' + p.coords.latitude.toFixed(2) + ' ' + p.coords.longitude.toFixed(2)); },
                function (e) { done('fail ' + e.message); });
              setTimeout(function () { done('no answer'); }, 25000);
            });
            """)))
        say("motion permission " + (await js(web, "return await Promise.race([DeviceOrientationEvent.requestPermission(), new Promise(function (r) { setTimeout(function () { r('no answer in 20 s'); }, 20000); })]);")))
        say("storage launches before this one: " + (await js(web, "var n = +localStorage.getItem('smoke') || 0; localStorage.setItem('smoke', n + 1); return String(n);")))
        say("save " + (await js(web, "GC.saveBlob(new Blob(['hello']), 'smoke.txt'); return 'clicked';")))
        await pause(6)
        say("share sheet up after 6 s: \(controller.presentedViewController is UIActivityViewController)")
        await pause(14)
        say("share sheet up after 20 s: \(controller.presentedViewController is UIActivityViewController)")
        controller.dismiss(animated: false)
        await pause(2)
        _ = await js(web, "document.querySelector('a.pageLink').click(); return 'go';")
        await pause(3)
        await wait(web, "night sky", "window.GC && GC.skyDebug && GC.skyDebug()", seconds: 150)
        _ = await js(web, "GC.Orient.alt = -55; window.dispatchEvent(new Event('resize')); return 'down';")
        await pause(25)
        say("night " + (await js(web, """
            var d = GC.skyDebug();
            return JSON.stringify({ page: location.pathname.split('/').pop(), alt: d.alt, sunAlt: d.sunAlt, place: d.place, picture: d.picture, errors: GC.errors });
            """)))
        say("SHOOT night")
        await pause(10)
    }
}
