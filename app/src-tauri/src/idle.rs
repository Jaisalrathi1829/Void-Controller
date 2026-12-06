//! A hidden main window gives back what it can.
//!
//! Hidden in the tray or minimized, the main window's page has nothing to
//! show and no one to show it to, but WebView2 keeps it running as if it
//! were on screen: its timers fire, and its memory stays where it was. So
//! when the window goes out of sight its page is told so (`IsVisible`, which
//! is also what makes `document.hidden` true and stops the page's own
//! polling), WebView2 is asked to keep its memory low, and the page is
//! suspended. When the window comes back, all three are undone, page first.
//!
//! The device itself is watched natively, not by the page, so nothing is
//! missed while the page sleeps: announcements, the tray, the widget (a
//! window of its own) carry on.
//!
//! Windows only. On a phone, Android looks after an application that is not
//! on screen.

use std::sync::atomic::{AtomicBool, Ordering};

/// Whether the main window's page is currently set idle. Kept so that the
/// many events a resize sends make one change, not one each.
static IDLE: AtomicBool = AtomicBool::new(false);

/// Sets the main window's page idle, or wakes it. Does nothing if it is
/// already so.
pub fn set(window: &tauri::WebviewWindow, idle: bool) {
    if IDLE.swap(idle, Ordering::SeqCst) == idle {
        return;
    }
    apply(window, idle);
}

#[cfg(windows)]
fn apply(window: &tauri::WebviewWindow, idle: bool) {
    let _ = window.with_webview(move |webview| {
        use webview2_com::Microsoft::Web::WebView2::Win32::{
            ICoreWebView2_19, ICoreWebView2_3, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
        };
        use webview2_com::TrySuspendCompletedHandler;
        use windows_core_61::Interface;

        let controller = webview.controller();
        // SAFETY: each call is a plain COM method on interfaces WebView2
        // handed to this process, made on the thread that owns them (Tauri
        // runs `with_webview` on the main thread). A failure of any of them
        // leaves the page as it was, which is only a missed saving.
        unsafe {
            let Ok(core) = controller.CoreWebView2() else {
                return;
            };
            if idle {
                let _ = controller.SetIsVisible(false);
                if let Ok(core19) = core.cast::<ICoreWebView2_19>() {
                    let _ = core19.SetMemoryUsageTargetLevel(COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW);
                }
                if let Ok(core3) = core.cast::<ICoreWebView2_3>() {
                    let handler = TrySuspendCompletedHandler::create(Box::new(|_, _| Ok(())));
                    let _ = core3.TrySuspend(&handler);
                }
            } else {
                if let Ok(core3) = core.cast::<ICoreWebView2_3>() {
                    let _ = core3.Resume();
                }
                if let Ok(core19) = core.cast::<ICoreWebView2_19>() {
                    let _ = core19.SetMemoryUsageTargetLevel(COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL);
                }
                let _ = controller.SetIsVisible(true);
            }
        }
    });
}

#[cfg(not(windows))]
fn apply(window: &tauri::WebviewWindow, idle: bool) {
    let _ = (window, idle);
}
