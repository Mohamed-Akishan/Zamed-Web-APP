// src/context/SiteContext.jsx
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { updateFaviconFromSettings } from "../services/faviconService";

const API_URL = (
    import.meta.env.VITE_API_URL ||
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
        ? "http://localhost:5000/api"
        : "https://zamed-backend-1.onrender.com/api")
).replace(/\/$/, "");

const SITE_SETTINGS_TIMEOUT_MS = 10000;

const DEFAULT_SITE_INFO = {
    siteName: "Zamed",
    siteEmail: "support@zamed.com",
    sitePhone: "+94 77 061 6154",
    siteAddress: "",
    logo: null,
    logoId: null,
    footerLogo: null,
    footerLogoId: null,
    favicon: null,
    faviconId: null,
    heroImage: null,
    heroTitle: "Style That Defines You",
    heroSubtitle: "Discover the latest trends",
    heroButtonText: "Shop Now",
    footerText: "© 2026, Zamed Premium Wear. All rights reserved.",
    currency: "USD",
    currencySymbol: "$",
    slides: [],
    socialLinks: {},
    fontSettings: {}
};

const CURRENCY_SYMBOLS = { USD: "$", EUR: "€", GBP: "£", LKR: "Rs" };

const safeParse = (value, fallback = {}) => {
    try {
        return JSON.parse(value) ?? fallback;
    } catch {
        return fallback;
    }
};

const unwrapSettings = (result) => {
    if (!result || typeof result !== "object") return {};
    return result.settings ?? result.data?.settings ?? result.data ?? result;
};

const isImageSource = (value) =>
    typeof value === "string" && (/^https?:\/\//i.test(value) || /^data:image\//i.test(value));

const normalizeSlides = (slides = []) => {
    if (!Array.isArray(slides)) return [];

    return slides
        .filter((slide) => slide && typeof slide === "object")
        .map((slide, index) => ({
            ...slide,
            id: slide.id ?? slide._id ?? `slide-${index + 1}`,
            image: isImageSource(slide.image)
                ? slide.image
                : isImageSource(slide.imageUrl)
                    ? slide.imageUrl
                    : null,
            active: slide.active !== false,
            order: Number(slide.order ?? index + 1)
        }))
        .sort((a, b) => a.order - b.order);
};

const buildImageManifest = (siteInfo) => ({
    logo: siteInfo.logo,
    logoId: siteInfo.logoId,
    footerLogo: siteInfo.footerLogo,
    footerLogoId: siteInfo.footerLogoId,
    favicon: siteInfo.favicon,
    faviconId: siteInfo.faviconId,
    heroImage: siteInfo.heroImage,
    heroImageId: siteInfo.heroImageId,
    loginBackground: siteInfo.loginBackground,
    loginBackgroundId: siteInfo.loginBackgroundId,
    registerBackground: siteInfo.registerBackground,
    registerBackgroundId: siteInfo.registerBackgroundId,
    authSideImage: siteInfo.authSideImage,
    authSideImageId: siteInfo.authSideImageId,
    loginPromoImage: siteInfo.loginPromoImage,
    loginPromoImageId: siteInfo.loginPromoImageId,
    registerPromoImage: siteInfo.registerPromoImage,
    registerPromoImageId: siteInfo.registerPromoImageId,
    genderMenBackground: siteInfo.genderMenBackground,
    genderMenBackgroundId: siteInfo.genderMenBackgroundId,
    genderWomenBackground: siteInfo.genderWomenBackground,
    genderWomenBackgroundId: siteInfo.genderWomenBackgroundId,
    genderKidsBackground: siteInfo.genderKidsBackground,
    genderKidsBackgroundId: siteInfo.genderKidsBackgroundId,
    slides: siteInfo.slides
});

const buildSiteInfo = (settings = {}, localInfo = {}, localImages = {}) => {
    const socialLinks = settings.socialLinks || localInfo.socialLinks || {};
    const fontSettings = settings.fontSettings || localInfo.fontSettings || {};
    const currency = settings.currency || localInfo.currency || "USD";

    const remoteSlides = normalizeSlides(settings.slides);
    const localSlides = normalizeSlides(localInfo.slides || localImages.slides);

    return {
        ...DEFAULT_SITE_INFO,
        ...localInfo,
        ...settings,
        siteName: settings.siteName || localInfo.siteName || DEFAULT_SITE_INFO.siteName,
        siteEmail: settings.siteEmail || localInfo.siteEmail || DEFAULT_SITE_INFO.siteEmail,
        sitePhone: settings.sitePhone || localInfo.sitePhone || DEFAULT_SITE_INFO.sitePhone,
        siteAddress: settings.siteAddress || localInfo.siteAddress || "",
        logo: isImageSource(settings.logo)
            ? settings.logo
            : isImageSource(localInfo.logo)
                ? localInfo.logo
                : isImageSource(localImages.logo)
                    ? localImages.logo
                    : null,
        footerLogo: isImageSource(settings.footerLogo)
            ? settings.footerLogo
            : isImageSource(localInfo.footerLogo)
                ? localInfo.footerLogo
                : isImageSource(localImages.footerLogo)
                    ? localImages.footerLogo
                    : null,
        favicon: isImageSource(settings.favicon)
            ? settings.favicon
            : isImageSource(localInfo.favicon)
                ? localInfo.favicon
                : isImageSource(localImages.favicon)
                    ? localImages.favicon
                    : null,
        heroImage: isImageSource(settings.heroImage)
            ? settings.heroImage
            : isImageSource(localInfo.heroImage)
                ? localInfo.heroImage
                : null,
        slides: remoteSlides.length > 0 ? remoteSlides : localSlides,
        socialLinks: {
            facebook: socialLinks.facebook || settings.facebookUrl || "",
            instagram: socialLinks.instagram || settings.instagramUrl || "",
            twitter: socialLinks.twitter || settings.twitterUrl || "",
            youtube: socialLinks.youtube || settings.youtubeUrl || "",
            linkedin: socialLinks.linkedin || settings.linkedinUrl || ""
        },
        fontSettings: {
            primaryFont: fontSettings.primaryFont || settings.primaryFont || "Inter",
            headingFont: fontSettings.headingFont || settings.headingFont || "Poppins",
            bodyFont: fontSettings.bodyFont || settings.bodyFont || "Inter",
            fontScale: fontSettings.fontScale || settings.fontScale || "medium"
        },
        currency,
        currencySymbol: CURRENCY_SYMBOLS[currency] || "$"
    };
};

const SiteContext = createContext({
    siteInfo: DEFAULT_SITE_INFO,
    loading: true,
    error: null,
    refreshSiteInfo: async () => {}
});

export const useSite = () => useContext(SiteContext);

export const SiteProvider = ({ children }) => {
    const [siteInfo, setSiteInfo] = useState(DEFAULT_SITE_INFO);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const mountedRef = useRef(true);
    const requestRef = useRef(null);

    const loadSiteInfo = useCallback(async () => {
        requestRef.current?.abort();
        const controller = new AbortController();
        requestRef.current = controller;

        let localSettings = {};
        let localInfo = {};
        let localImages = {};

        try {
            localSettings = safeParse(localStorage.getItem("site_settings"), {});
            localInfo = safeParse(localStorage.getItem("site_info"), {});
            localImages = safeParse(localStorage.getItem("site_images"), {});
        } catch (storageError) {
            console.warn("Unable to read cached website settings:", storageError);
        }

        let timeoutId;
        try {
            setLoading(true);
            timeoutId = setTimeout(() => controller.abort(), SITE_SETTINGS_TIMEOUT_MS);

            const response = await fetch(`${API_URL}/settings`, {
                method: "GET",
                headers: { Accept: "application/json" },
                cache: "no-store",
                signal: controller.signal
            });

            const result = await response.json().catch(() => ({}));
            if (!response.ok || result.success === false) {
                throw new Error(result.message || `Settings request failed (${response.status})`);
            }

            const remoteSettings = unwrapSettings(result);
            const nextSiteInfo = buildSiteInfo(remoteSettings);
            const imageManifest = buildImageManifest(nextSiteInfo);

            // Cache only public server data. The server remains authoritative.
            const cachedSettings = JSON.stringify(remoteSettings);
            const cachedSiteInfo = JSON.stringify(nextSiteInfo);
            const cachedImages = JSON.stringify(imageManifest);
            if (localStorage.getItem("site_settings") !== cachedSettings) {
                localStorage.setItem("site_settings", cachedSettings);
            }
            if (localStorage.getItem("site_info") !== cachedSiteInfo) {
                localStorage.setItem("site_info", cachedSiteInfo);
            }
            if (localStorage.getItem("site_images") !== cachedImages) {
                localStorage.setItem("site_images", cachedImages);
            }

            if (mountedRef.current) {
                setSiteInfo(nextSiteInfo);
                setError(null);
                updateFaviconFromSettings(nextSiteInfo);
                window.dispatchEvent(new CustomEvent("siteInfoUpdated", {
                    detail: nextSiteInfo
                }));
                window.dispatchEvent(new CustomEvent("siteImagesUpdated", {
                    detail: imageManifest
                }));
                window.dispatchEvent(new CustomEvent("logoUpdated", {
                    detail: { logo: nextSiteInfo.logo, logoId: nextSiteInfo.logoId }
                }));
                window.dispatchEvent(new CustomEvent("heroSlidesUpdated", {
                    detail: { slides: nextSiteInfo.slides }
                }));
            }
        } catch (loadError) {
            if (
                loadError?.name === "AbortError" &&
                (!mountedRef.current || requestRef.current !== controller)
            ) {
                return;
            }

            const error = loadError?.name === "AbortError"
                ? new Error(`Website settings request timed out after ${SITE_SETTINGS_TIMEOUT_MS / 1000} seconds`)
                : loadError;
            const errorMessage = error?.message === "Failed to fetch"
                ? "The backend could not be reached. Check the API connection and retry."
                : error?.message || "Unable to load website settings";

            console.warn("Unable to load server settings; using browser cache:", error);
            const fallbackInfo = buildSiteInfo(localSettings, localInfo, localImages);

            if (mountedRef.current) {
                setSiteInfo(fallbackInfo);
                setError(errorMessage);
                updateFaviconFromSettings(fallbackInfo);
            }
        } finally {
            clearTimeout(timeoutId);
            if (mountedRef.current && requestRef.current === controller) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        mountedRef.current = true;
        loadSiteInfo();

        const refresh = () => loadSiteInfo();
        const handleStorage = (event) => {
            if (["site_settings", "site_info", "site_images"].includes(event.key)) {
                loadSiteInfo();
            }
        };

        window.addEventListener("settingsSaved", refresh);
        window.addEventListener("storage", handleStorage);

        return () => {
            mountedRef.current = false;
            requestRef.current?.abort();
            window.removeEventListener("settingsSaved", refresh);
            window.removeEventListener("storage", handleStorage);
        };
    }, [loadSiteInfo]);

    const value = useMemo(() => ({
        siteInfo,
        loading,
        error,
        refreshSiteInfo: loadSiteInfo
    }), [siteInfo, loading, error, loadSiteInfo]);

    return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
};

export default SiteContext;
