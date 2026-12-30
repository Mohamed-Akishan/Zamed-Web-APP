const DEFAULT_FAVICON = "/favicon.svg";

const getFaviconType = (faviconUrl) => {
    const dataType = faviconUrl.match(/^data:(image\/[^;,]+)/i)?.[1];
    if (dataType) return dataType;

    try {
        const pathname = new URL(faviconUrl, window.location.href).pathname;
        const extension = pathname.split(".").pop()?.toLowerCase();
        return {
            ico: "image/x-icon",
            png: "image/png",
            jpg: "image/jpeg",
            jpeg: "image/jpeg",
            webp: "image/webp",
            gif: "image/gif",
            svg: "image/svg+xml"
        }[extension] || "";
    } catch {
        return "";
    }
};

const withCacheVersion = (faviconUrl, version) => {
    if (faviconUrl.startsWith("data:")) return faviconUrl;

    try {
        const url = new URL(faviconUrl, window.location.href);
        url.searchParams.set("v", String(version || faviconUrl));
        return url.href;
    } catch {
        return faviconUrl;
    }
};

export const updateFavicon = (faviconUrl, version) => {
    if (typeof document === "undefined") return false;

    const source = typeof faviconUrl === "string" &&
        (/^https?:\/\//i.test(faviconUrl) || /^data:image\//i.test(faviconUrl))
        ? faviconUrl
        : DEFAULT_FAVICON;
    const iconLinks = Array.from(document.querySelectorAll("link[rel~='icon']"));
    let iconLink = document.getElementById("dynamic-favicon") || iconLinks[0];

    if (!iconLink) {
        iconLink = document.createElement("link");
        document.head.appendChild(iconLink);
    }

    iconLinks.forEach((link) => {
        if (link !== iconLink) link.remove();
    });

    iconLink.id = "dynamic-favicon";
    iconLink.rel = "icon";
    iconLink.href = withCacheVersion(source, version);

    const type = getFaviconType(source);
    if (type) {
        iconLink.type = type;
    } else {
        iconLink.removeAttribute("type");
    }

    let appleLink = document.getElementById("apple-touch-icon");
    if (!appleLink) {
        appleLink = document.createElement("link");
        appleLink.id = "apple-touch-icon";
        appleLink.rel = "apple-touch-icon";
        appleLink.sizes = "180x180";
        document.head.appendChild(appleLink);
    }
    appleLink.href = withCacheVersion(source, version);

    return true;
};

export const updateFaviconFromSettings = (settings = {}) =>
    updateFavicon(settings.favicon, settings.updatedAt || settings.faviconId);

export default { updateFavicon, updateFaviconFromSettings };
