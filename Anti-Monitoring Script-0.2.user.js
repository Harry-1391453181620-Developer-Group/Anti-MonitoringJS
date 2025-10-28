// ==UserScript==
// @name         Anti-Monitoring Script
// @namespace    http://tampermonkey.net/
// @version      0.2
// @description  This script aims to save our privacy!!
// @author       Harry-1391453181620 Developer Group
// @match        *://*/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // 重写 navigator.mediaDevices.getUserMedia 方法
    navigator.mediaDevices.getUserMedia = new Proxy(navigator.mediaDevices.getUserMedia, {
        apply(target, thisArg, argumentsList) {
            const constraints = argumentsList[0];
            if (constraints.video && !document.URL.includes('expected-video-website.com')) { // 增加例外网站判断
                console.warn('网站尝试访问摄像头或屏幕录制权限，已阻止。');
                return Promise.reject(new Error('屏幕或视频捕获权限被拒绝。'));
            }
            return target.apply(thisArg, argumentsList);
        }
    });

    // 阻止网站通过其他方式访问屏幕录制
    if (typeof navigator.mediaDevices.getDisplayMedia === 'function') {
        navigator.mediaDevices.getDisplayMedia = new Proxy(navigator.mediaDevices.getDisplayMedia, {
            apply(target, thisArg, argumentsList) {
                console.warn('网站尝试访问屏幕录制权限，已阻止。');
                return Promise.reject(new Error('屏幕捕获权限被拒绝。'));
            }
        });
    }

    // 阻止网站通过 Canvas API 截图
    HTMLCanvasElement.prototype.toDataURL = new Proxy(HTMLCanvasElement.prototype.toDataURL, {
        apply(target, thisArg, argumentsList) {
            console.warn('网站尝试通过 Canvas API 截图，已阻止。');
            return 'data:,';
        }
    });

    // 阻止网站通过 WebGL API 截图
    WebGLRenderingContext.prototype.readPixels = new Proxy(WebGLRenderingContext.prototype.readPixels, {
        apply(target, thisArg, argumentsList) {
            console.warn('网站尝试通过 WebGL 读取像素，已阻止。');
            return null;
        }
    });

    // 阻止网站通过 WebRTC 访问屏幕
    RTCPeerConnection.prototype.createOffer = new Proxy(RTCPeerConnection.prototype.createOffer, {
        apply(target, thisArg, argumentsList) {
            console.warn('网站尝试通过 WebRTC 访问屏幕，已阻止。');
            return Promise.reject(new Error('通过 WebRTC 共享屏幕的权限被拒绝。'));
        }
    });

    // 阻止网站通过 WebRTC 添加媒体流或轨道
    RTCPeerConnection.prototype.addStream = new Proxy(RTCPeerConnection.prototype.addStream, {
        apply(target, thisArg, argumentsList) {
            console.warn('网站尝试通过 WebRTC 添加媒体流，已阻止。');
            return null;
        }
    });

    RTCPeerConnection.prototype.addTrack = new Proxy(RTCPeerConnection.prototype.addTrack, {
        apply(target, thisArg, argumentsList) {
            console.warn('网站尝试通过 WebRTC 添加媒体轨道，已阻止。');
            return null;
        }
    });

    // 阻止网站通过 MediaRecorder 录制屏幕
    if (typeof MediaRecorder !== 'undefined') {
        MediaRecorder.prototype.start = function() {
            console.warn('网站尝试通过 MediaRecorder 录制屏幕，已阻止。');
            return null;
        };
    }

    // 阻止网站访问屏幕信息，但返回虚拟的屏幕尺寸
    Object.defineProperty(window, 'screen', {
        get() {
            console.warn('网站尝试访问屏幕信息，已阻止。');
            return {
                width: 1920,
                height: 1080,
                availWidth: 1920,
                availHeight: 1080,
                colorDepth: 24,
                pixelDepth: 24
            };
        }
    });

    // 阻止网站监听鼠标移动事件，但保留其他事件
    document.addEventListener = new Proxy(document.addEventListener, {
        apply(target, thisArg, argumentsList) {
            const [type, listener] = argumentsList;
            if (type === 'pointermove' && !document.URL.includes('expected-web-component.com')) { // 增加例外网站判断
                console.warn('网站尝试监听鼠标移动事件，已阻止。');
                return null;
            }
            return target.apply(thisArg, argumentsList);
        }
    });

    // 阻止网站监听键盘事件，但保留其他事件
    document.addEventListener = new Proxy(document.addEventListener, {
        apply(target, thisArg, argumentsList) {
            const [type, listener] = argumentsList;
            if ((type === 'keydown' || type === 'keypress' || type === 'keyup') && !document.URL.includes('expected-keyboard-website.com')) { // 增加例外网站判断
                console.warn('网站尝试监听键盘事件，已阻止。');
                return null;
            }
            return target.apply(thisArg, argumentsList);
        }
    });

    // 阻止网站监听鼠标点击事件，但保留其他事件
    document.addEventListener = new Proxy(document.addEventListener, {
        apply(target, thisArg, argumentsList) {
            const [type, listener] = argumentsList;
            if ((type === 'mousedown' || type === 'mouseup' || type === 'click') && !document.URL.includes('expected-mouse-click-website.com')) { // 增加例外网站判断
                console.warn('网站尝试监听鼠标点击事件，已阻止。');
                return null;
            }
            return target.apply(thisArg, argumentsList);
        }
    });

    // 阻止网站获取视频轨道
    if (typeof MediaStream !== 'undefined') {
        MediaStream.prototype.getVideoTracks = new Proxy(MediaStream.prototype.getVideoTracks, {
            apply(target, thisArg, argumentsList) {
                console.warn('网站尝试获取视频轨道，已阻止。');
                return [];
            }
        });
    }

    // 阻止 WebRTC 数据通道创建
    RTCPeerConnection.prototype.createDataChannel = new Proxy(RTCPeerConnection.prototype.createDataChannel, {
        apply(target, thisArg, argumentsList) {
            console.warn('网站尝试创建 WebRTC 数据通道，已阻止。');
            return null;
        }
    });

    // 阻止 WebRTC 获取统计信息
    RTCPeerConnection.prototype.getStats = new Proxy(RTCPeerConnection.prototype.getStats, {
        apply(target, thisArg, argumentsList) {
            console.warn('网站尝试获取 WebRTC 统计信息，已阻止。');
            return Promise.resolve(new RTCStatsReport());
        }
    });

    // 阻止 MediaRecorder 实例创建
    if (typeof MediaRecorder !== 'undefined') {
        MediaRecorder = new Proxy(MediaRecorder, {
            construct(target, argumentsList) {
                console.warn('网站尝试创建 MediaRecorder 实例，已阻止。');
                return new (function() {
                    this.start = function() {
                        console.warn('MediaRecorder 实例的 start 方法已阻止。');
                        return null;
                    };
                    this.stop = function() {
                        console.warn('MediaRecorder 实例的 stop 方法已阻止。');
                        return null;
                    };
                })();
            }
        });
    }

    // 尝试阻止网站通过 WebSocket 发送数据
    WebSocket.prototype.send = new Proxy(WebSocket.prototype.send, {
        apply(target, thisArg, argumentsList) {
            console.warn('网站尝试通过 WebSocket 发送数据，已阻止。');
            return null;
        }
    });

    // 尝试阻止网站通过 XMLHttpRequest 发送数据
    XMLHttpRequest.prototype.send = new Proxy(XMLHttpRequest.prototype.send, {
        apply(target, thisArg, argumentsList) {
            console.warn('网站尝试通过 XMLHttpRequest 发送数据，已阻止。');
            return null;
        }
    });

    // 尝试阻止网站通过 Fetch API 发送数据
    fetch = new Proxy(fetch, {
        apply(target, thisArg, argumentsList) {
            console.warn('网站尝试通过 Fetch API 发送数据，已阻止。');
            return Promise.reject(new Error('Fetch API 已被阻止。'));
        }
    });

    // 阻止网站读取剪贴板内容
    if (typeof navigator.clipboard !== 'undefined') {
        navigator.clipboard.readText = new Proxy(navigator.clipboard.readText, {
            apply(target, thisArg, argumentsList) {
                console.warn('网站尝试读取剪贴板内容，已阻止。');
                return Promise.reject(new Error('剪贴板访问权限被拒绝。'));
            }
        });
        navigator.clipboard.writeText = new Proxy(navigator.clipboard.writeText, {
            apply(target, thisArg, argumentsList) {
                console.warn('网站尝试写入剪贴板内容，已阻止。');
                return Promise.reject(new Error('剪贴板访问权限被拒绝。'));
            }
        });
    }

    // 尝试检测并阻止网站通过 setInterval 和 setTimeout 发送数据
    setInterval = new Proxy(setInterval, {
        apply(target, thisArg, argumentsList) {
            const [callback, interval] = argumentsList;
            if (typeof callback === 'function' && !document.URL.includes('expected-interval-website.com')) { // 增加例外网站判断
                return target(function() {
                    console.warn('网站尝试通过 setInterval 发送数据，已阻止。');
                }, interval);
            }
            return target.apply(thisArg, argumentsList);
        }
    });

    setTimeout = new Proxy(setTimeout, {
        apply(target, thisArg, argumentsList) {
            const [callback, interval] = argumentsList;
            if (typeof callback === 'function' && !document.URL.includes('expected-timeout-website.com')) { // 增加例外网站判断
                return target(function() {
                    console.warn('网站尝试通过 setTimeout 发送数据，已阻止。');
                }, interval);
            }
            return target.apply(thisArg, argumentsList);
        }
    });

})();
