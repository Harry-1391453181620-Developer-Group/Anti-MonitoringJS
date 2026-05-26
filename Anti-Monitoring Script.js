// ==UserScript==
// @name         Anti-Monitoring Script
// @namespace    http://tampermonkey.net/
// @version      1.1
// @description  保护隐私：控制摄像头/麦克风/屏幕共享，干扰Canvas/WebGL指纹，阻止剪贴板静默读取。不破坏网站正常功能。
// @author       Harry-1391453181620 Developer Group (Revised)
// @match        *://*/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // ================= 用户配置 =================
    const CONFIG = {
        // 白名单：这些域名下的网站可以正常使用摄像头、麦克风、屏幕共享（精确匹配或子域名匹配）
        cameraWhitelist: [
            'meet.google.com',
            'zoom.us',
            'teams.microsoft.com',
            'web.skype.com',
            'hangouts.google.com',
            'whereby.com',
            'jitsi.riot.im'
        ],
        // 是否干扰Canvas指纹 (true: 添加微小噪声, false: 完全不变)
        canvasFingerprintProtection: true,
        // 是否干扰WebGL指纹 (true: 添加噪声/返回假数据)
        webglFingerprintProtection: true,
        // 是否阻止网站静默读取剪贴板 (写操作放行，以免破坏“复制链接”等正常功能)
        blockClipboardRead: true,
        // 是否模拟屏幕尺寸/色彩深度等 (不建议开启，可能导致布局异常)
        spoofScreenInfo: false,
        // 控制台输出警告
        verbose: true
    };

    // 从存储中加载用户自定义白名单
    function loadUserWhitelist() {
        try {
            const saved = GM_getValue('cameraWhitelist', null);
            if (saved && Array.isArray(saved)) {
                CONFIG.cameraWhitelist = saved;
            }
        } catch(e) {}
    }
    loadUserWhitelist();

    // 注册菜单命令，让用户可以添加当前网站到白名单
    if (typeof GM_registerMenuCommand !== 'undefined') {
        GM_registerMenuCommand('➕ 将当前网站加入摄像头白名单', () => {
            const host = window.location.hostname;
            if (!CONFIG.cameraWhitelist.includes(host)) {
                CONFIG.cameraWhitelist.push(host);
                GM_setValue('cameraWhitelist', CONFIG.cameraWhitelist);
                alert(`已添加 ${host} 到白名单，刷新后生效。`);
            } else {
                alert(`${host} 已在白名单中。`);
            }
        });
        GM_registerMenuCommand('📋 查看摄像头白名单', () => {
            alert('当前白名单:\n' + CONFIG.cameraWhitelist.join('\n'));
        });
    }

    // 辅助函数：检查当前网站是否在白名单中（精确匹配或子域名匹配）
    function isWhitelisted() {
        const host = window.location.hostname;
        return CONFIG.cameraWhitelist.some(domain => {
            return host === domain || host.endsWith('.' + domain);
        });
    }

    // 控制台输出
    function logWarning(msg) {
        if (CONFIG.verbose) {
            console.warn(`[Anti-Monitoring] ${msg}`);
        }
    }

    // ================= 1. 保护摄像头/麦克风/屏幕共享 =================
    const originalGetUserMedia = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
    const originalGetDisplayMedia = navigator.mediaDevices?.getDisplayMedia?.bind(navigator.mediaDevices);

    if (originalGetUserMedia) {
        navigator.mediaDevices.getUserMedia = new Proxy(originalGetUserMedia, {
            apply(target, thisArg, args) {
                const constraints = args[0];
                const wantsVideo = constraints && (constraints.video || constraints.audio === false);
                if (wantsVideo && !isWhitelisted()) {
                    logWarning('网站尝试访问摄像头/麦克风，已阻止（非白名单）');
                    return Promise.reject(new DOMException('Permission denied by Anti-Monitoring script', 'NotAllowedError'));
                }
                return target.apply(thisArg, args);
            }
        });
    }

    if (originalGetDisplayMedia) {
        navigator.mediaDevices.getDisplayMedia = new Proxy(originalGetDisplayMedia, {
            apply(target, thisArg, args) {
                if (!isWhitelisted()) {
                    logWarning('网站尝试获取屏幕共享，已阻止');
                    return Promise.reject(new DOMException('Screen capture permission denied', 'NotAllowedError'));
                }
                return target.apply(thisArg, args);
            }
        });
    }

    // ================= 2. 干扰 Canvas 指纹（添加微小噪声，不影响正常截图） =================
    if (CONFIG.canvasFingerprintProtection) {
        const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
        const originalToBlob = HTMLCanvasElement.prototype.toBlob;

        // 辅助：给canvas添加噪声（仅当尺寸较小，疑似指纹采集）
        function addNoiseToCanvas(canvas) {
            if (canvas.width <= 256 && canvas.height <= 256) {
                try {
                    const ctx = canvas.getContext('2d');
                    if (ctx) {
                        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                        for (let i = 0; i < imageData.data.length; i += 4) {
                            if (Math.random() < 0.01) {
                                imageData.data[i] ^= Math.floor(Math.random() * 256);
                                imageData.data[i+1] ^= Math.floor(Math.random() * 256);
                                imageData.data[i+2] ^= Math.floor(Math.random() * 256);
                            }
                        }
                        ctx.putImageData(imageData, 0, 0);
                    }
                } catch(e) { /* 静默失败 */ }
            }
        }

        HTMLCanvasElement.prototype.toDataURL = function(type, quality) {
            if (CONFIG.canvasFingerprintProtection) addNoiseToCanvas(this);
            return originalToDataURL.call(this, type, quality);
        };

        HTMLCanvasElement.prototype.toBlob = function(callback, type, quality) {
            if (CONFIG.canvasFingerprintProtection) addNoiseToCanvas(this);
            return originalToBlob.call(this, callback, type, quality);
        };

        if (CONFIG.verbose) {
            logWarning('Canvas指纹保护已启用（小尺寸canvas会被添加微量噪声，可能轻微影响图标渲染）');
        }
    }

    // ================= 3. 干扰 WebGL 指纹 =================
    if (CONFIG.webglFingerprintProtection && typeof WebGLRenderingContext !== 'undefined') {
        const originalGetParameter = WebGLRenderingContext.prototype.getParameter;
        WebGLRenderingContext.prototype.getParameter = new Proxy(originalGetParameter, {
            apply(target, thisArg, args) {
                const param = args[0];
                if (param === 0x1F00 || param === 0x1F01) { // VENDOR, RENDERER
                    logWarning('WebGL指纹读取 (VENDOR/RENDERER)，返回假值');
                    return 'Anti-Monitoring Spoofed';
                }
                if (param === 0x8B8C) { // SHADING_LANGUAGE_VERSION
                    return 'WebGL GLSL ES 1.0 (Spoofed)';
                }
                return target.apply(thisArg, args);
            }
        });

        const originalReadPixels = WebGLRenderingContext.prototype.readPixels;
        WebGLRenderingContext.prototype.readPixels = function(x, y, width, height, format, type, pixels) {
            const result = originalReadPixels.call(this, x, y, width, height, format, type, pixels);
            // 仅当像素总数较小且为 Uint8Array 时添加噪声，避免破坏其他类型
            if (width * height <= 256 * 256 && pixels instanceof Uint8Array) {
                for (let i = 0; i < pixels.length; i += 100) {
                    if (pixels[i] !== undefined) pixels[i] ^= 1;
                }
                logWarning('WebGL readPixels 调用，已添加噪声干扰');
            }
            return result;
        };
    }

    // ================= 4. 阻止静默读取剪贴板（写操作放行） =================
    if (CONFIG.blockClipboardRead && navigator.clipboard) {
        const originalReadText = navigator.clipboard.readText;
        const originalRead = navigator.clipboard.read;

        if (originalReadText) {
            navigator.clipboard.readText = new Proxy(originalReadText, {
                apply(target, thisArg, args) {
                    logWarning('网站尝试读取剪贴板文本，已阻止');
                    return Promise.reject(new DOMException('Clipboard read blocked by extension', 'NotAllowedError'));
                }
            });
        }
        if (originalRead) {
            navigator.clipboard.read = new Proxy(originalRead, {
                apply(target, thisArg, args) {
                    logWarning('网站尝试读取剪贴板内容，已阻止');
                    return Promise.reject(new DOMException('Clipboard read blocked', 'NotAllowedError'));
                }
            });
        }
        // 注意：writeText 和 write 故意保留，避免破坏正常的复制功能
    }

    // ================= 5. 可选：模拟屏幕信息（默认关闭） =================
    if (CONFIG.spoofScreenInfo) {
        const fakeScreen = {
            width: 1920,
            height: 1080,
            availWidth: 1920,
            availHeight: 1040,
            colorDepth: 24,
            pixelDepth: 24,
            availLeft: 0,
            availTop: 0,
            orientation: { type: 'landscape-primary', angle: 0 }
        };
        Object.defineProperty(window, 'screen', {
            get() {
                logWarning('网站尝试访问屏幕信息，返回假数据');
                return fakeScreen;
            },
            configurable: false
        });
    }

    // ================= 启动提示 =================
    logWarning('Anti-Monitoring Script 已启动 (v1.1 安全模式)。摄像头/麦克风仅白名单网站可用，Canvas/WebGL指纹已干扰，剪贴板读取已阻止。');
})();