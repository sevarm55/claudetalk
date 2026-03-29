(function () {
  "use strict";

  // Find our script tag and read data attributes
  var scripts = document.getElementsByTagName("script");
  var currentScript = scripts[scripts.length - 1];
  for (var i = 0; i < scripts.length; i++) {
    if (scripts[i].hasAttribute("data-key") && scripts[i].src.indexOf("widget.js") !== -1) {
      currentScript = scripts[i];
      break;
    }
  }

  var widgetKey = currentScript.getAttribute("data-key");
  if (!widgetKey) {
    console.error("ClaudeTalk: data-key attribute is required");
    return;
  }

  // Determine base URL from script src
  var scriptSrc = currentScript.src;
  var baseUrl = scriptSrc.substring(0, scriptSrc.lastIndexOf("/"));
  // Go up from /widget.js to get origin
  baseUrl = baseUrl.replace(/\/+$/, "");

  // Default config
  var config = {
    primaryColor: "#7c3aed",
    position: "bottom-right",
    businessName: "",
  };

  // Fetch config
  fetch(baseUrl + "/api/config?key=" + encodeURIComponent(widgetKey))
    .then(function (r) { return r.json(); })
    .then(function (data) {
      if (!data.error) {
        config.primaryColor = data.primaryColor || config.primaryColor;
        config.position = data.position || config.position;
        config.businessName = data.businessName || "";
      }
      createWidget();
    })
    .catch(function () {
      createWidget();
    });

  function createWidget() {
    // Create host element
    var host = document.createElement("div");
    host.id = "claudetalk-widget-host";
    document.body.appendChild(host);

    // Shadow DOM to avoid style conflicts
    var shadow = host.attachShadow({ mode: "closed" });

    // Styles
    var style = document.createElement("style");
    style.textContent = [
      "@keyframes ct-pulse {",
      "  0%, 100% { box-shadow: 0 0 0 0 " + config.primaryColor + "66; }",
      "  50% { box-shadow: 0 0 0 12px " + config.primaryColor + "00; }",
      "}",
      "@keyframes ct-fadein {",
      "  from { opacity: 0; transform: scale(0.9) translateY(10px); }",
      "  to { opacity: 1; transform: scale(1) translateY(0); }",
      "}",
      ".ct-button {",
      "  position: fixed;",
      "  " + (config.position === "bottom-left" ? "left" : "right") + ": 20px;",
      "  bottom: 20px;",
      "  width: 60px;",
      "  height: 60px;",
      "  border-radius: 50%;",
      "  background: " + config.primaryColor + ";",
      "  border: none;",
      "  cursor: pointer;",
      "  display: flex;",
      "  align-items: center;",
      "  justify-content: center;",
      "  z-index: 2147483646;",
      "  animation: ct-pulse 2s infinite;",
      "  transition: transform 0.2s;",
      "  box-shadow: 0 4px 16px rgba(0,0,0,0.3);",
      "}",
      ".ct-button:hover { transform: scale(1.1); }",
      ".ct-button svg { width: 28px; height: 28px; fill: white; }",
      ".ct-overlay {",
      "  position: fixed;",
      "  " + (config.position === "bottom-left" ? "left" : "right") + ": 20px;",
      "  bottom: 90px;",
      "  width: 400px;",
      "  height: 600px;",
      "  max-width: calc(100vw - 40px);",
      "  max-height: calc(100vh - 110px);",
      "  z-index: 2147483647;",
      "  border-radius: 16px;",
      "  overflow: hidden;",
      "  box-shadow: 0 8px 40px rgba(0,0,0,0.5);",
      "  animation: ct-fadein 0.3s ease;",
      "}",
      ".ct-overlay iframe {",
      "  width: 100%;",
      "  height: 100%;",
      "  border: none;",
      "}",
      ".ct-close {",
      "  position: absolute;",
      "  top: 6px;",
      "  right: 6px;",
      "  width: 28px;",
      "  height: 28px;",
      "  border-radius: 50%;",
      "  background: rgba(0,0,0,0.5);",
      "  border: none;",
      "  cursor: pointer;",
      "  color: white;",
      "  font-size: 16px;",
      "  display: flex;",
      "  align-items: center;",
      "  justify-content: center;",
      "  z-index: 1;",
      "  line-height: 1;",
      "}",
      "@media (max-width: 480px) {",
      "  .ct-overlay {",
      "    left: 0; right: 0; bottom: 0; top: 0;",
      "    width: 100%; height: 100%;",
      "    max-width: 100%; max-height: 100%;",
      "    border-radius: 0;",
      "  }",
      "}",
    ].join("\n");
    shadow.appendChild(style);

    // Floating button
    var btn = document.createElement("button");
    btn.className = "ct-button";
    btn.setAttribute("aria-label", "Open chat");
    btn.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' +
      '<path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/>' +
      "</svg>";
    shadow.appendChild(btn);

    var overlay = null;

    function openOverlay() {
      if (overlay) return;
      btn.style.display = "none";

      var wrap = document.createElement("div");
      wrap.className = "ct-overlay";
      wrap.style.position = "fixed";

      var closeBtn = document.createElement("button");
      closeBtn.className = "ct-close";
      closeBtn.innerHTML = "&times;";
      closeBtn.onclick = closeOverlay;
      wrap.appendChild(closeBtn);

      var iframe = document.createElement("iframe");
      iframe.src = baseUrl + "/widget?key=" + encodeURIComponent(widgetKey);
      iframe.allow = "microphone; autoplay";
      wrap.appendChild(iframe);

      shadow.appendChild(wrap);
      overlay = wrap;
    }

    function closeOverlay() {
      if (overlay) {
        shadow.removeChild(overlay);
        overlay = null;
      }
      btn.style.display = "flex";
    }

    btn.onclick = openOverlay;

    // Listen for close message from iframe
    window.addEventListener("message", function (e) {
      if (e.data && e.data.type === "claudetalk-close") {
        closeOverlay();
      }
    });
  }
})();
