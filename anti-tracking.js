// ==UserScript==
// @name         Web Tracker (Tampermonkey)
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Tracks page views, clicks, scroll depth, time on page.
// @author       Assistant
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // ================= CONFIGURATION =================
    const LOG_URL = "https://your-server.com/api/track"; // ✅ CHANGE THIS
    const USE_REMOTE = false;  // Set to true when LOG_URL is ready
    const USE_LOCAL_STORAGE = true;  // Fallback / offline storage

    // Session tracking
    const startTime = Date.now();
    let maxScrollPercent = 0;
    let pageUrl = window.location.href;
    let pageTitle = document.title;

    // Store events before sending
    let eventQueue = [];

    // ================= HELPER: SEND EVENT =================
    function sendEvent(eventType, eventData) {
        const payload = {
            type: eventType,
            url: pageUrl,
            title: pageTitle,
            timestamp: new Date().toISOString(),
            sessionStartMs: startTime,
            data: eventData
        };

        // Add to local queue
        if (USE_LOCAL_STORAGE) {
            let stored = JSON.parse(localStorage.getItem('tracker_logs') || '[]');
            stored.push(payload);
            localStorage.setItem('tracker_logs', JSON.stringify(stored));
        }

        // Remote send if enabled
        if (USE_REMOTE && LOG_URL) {
            GM_xmlhttpRequest({
                method: "POST",
                url: LOG_URL,
                headers: { "Content-Type": "application/json" },
                data: JSON.stringify(payload),
                timeout: 5000,
                onerror: function(err) {
                    console.warn("[Tracker] Failed to send event:", err);
                }
            });
        }

        console.log("[Tracker]", eventType, eventData);
    }

    // ================= PAGE VIEW =================
    function trackPageView() {
        sendEvent("page_view", { referrer: document.referrer });
    }

    // ================= CLICK TRACKING =================
    function trackClicks() {
        document.addEventListener('click', function(e) {
            let target = e.target;
            let selector = '';
            let text = '';

            // Build simple selector
            if (target.id) {
                selector = `#${target.id}`;
            } else if (target.className && typeof target.className === 'string') {
                selector = `.${target.className.split(' ')[0]}`;
            } else {
                selector = target.tagName.toLowerCase();
            }

            text = target.innerText ? target.innerText.trim().substring(0, 100) : '';

            sendEvent("click", {
                selector: selector,
                tag: target.tagName,
                text: text,
                href: target.href || null
            });
        }, true);
    }

    // ================= SCROLL DEPTH =================
    function trackScrollDepth() {
        let thresholds = [25, 50, 75, 100];
        let triggered = {};

        function getScrollPercent() {
            const winHeight = window.innerHeight;
            const docHeight = document.documentElement.scrollHeight;
            const scrollTop = window.scrollY || document.documentElement.scrollTop;
            const maxScroll = docHeight - winHeight;
            if (maxScroll <= 0) return 100;
            return Math.floor((scrollTop / maxScroll) * 100);
        }

        function checkScroll() {
            let percent = getScrollPercent();
            if (percent > maxScrollPercent) maxScrollPercent = percent;

            for (let t of thresholds) {
                if (!triggered[t] && percent >= t) {
                    triggered[t] = true;
                    sendEvent("scroll_depth", { depthPercent: t });
                }
            }
        }

        window.addEventListener('scroll', function() {
            requestAnimationFrame(checkScroll);
        });
        // initial check
        setTimeout(checkScroll, 1000);
        window.addEventListener('resize', checkScroll);
    }

    // ================= TIME ON PAGE (before unload) =================
    function trackTimeOnPage() {
        window.addEventListener('beforeunload', function() {
            const timeSpentSec = Math.floor((Date.now() - startTime) / 1000);
            sendEvent("time_on_page", { seconds: timeSpentSec, maxScrollPercent: maxScrollPercent });
        });
    }

    // ================= HISTORY API (SPA navigation) =================
    function trackSPANavigation() {
        let lastUrl = location.href;
        new MutationObserver(() => {
            const url = location.href;
            if (url !== lastUrl) {
                lastUrl = url;
                pageUrl = url;
                pageTitle = document.title;
                trackPageView();
            }
        }).observe(document, { subtree: true, childList: true });

        // Override pushState / replaceState
        const originalPushState = history.pushState;
        const originalReplaceState = history.replaceState;
        function urlChanged() {
            pageUrl = location.href;
            pageTitle = document.title;
            trackPageView();
        }
        history.pushState = function(...args) {
            originalPushState.apply(this, args);
            urlChanged();
        };
        history.replaceState = function(...args) {
            originalReplaceState.apply(this, args);
            urlChanged();
        };
        window.addEventListener('popstate', urlChanged);
    }

    // ================= EXPORT LOGS (for debugging) =================
    function exportLogs() {
        if (USE_LOCAL_STORAGE) {
            let logs = localStorage.getItem('tracker_logs');
            if (logs) {
                console.log("[Tracker] Export logs: ");
                console.log(JSON.parse(logs));
            }
        }
    }

    // ================= INIT =================
    function init() {
        trackPageView();
        trackClicks();
        trackScrollDepth();
        trackTimeOnPage();
        trackSPANavigation();

        // Optional: export logs every 30s for debugging
        setInterval(exportLogs, 30000);
    }

    // Start after DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
