export const isRemoteHttpImage = (source) =>
    typeof source === "string" && /^https?:\/\//i.test(source);

export const loadImageForCanvas = (source) => new Promise((resolve, reject) => {
    if (typeof source !== "string" || !source) {
        reject(new Error("No valid image source was provided."));
        return;
    }

    const image = new Image();
    const remote = isRemoteHttpImage(source);

    image.onload = () => {
        image.onload = null;
        image.onerror = null;
        resolve(image);
    };
    image.onerror = () => {
        image.onload = null;
        image.onerror = null;
        reject(new Error(
            remote
                ? "Unable to load this remote image for editing. Its host must allow anonymous CORS access."
                : "Unable to load this image for editing."
        ));
    };

    if (remote) {
        image.crossOrigin = "anonymous";
    }

    image.src = source;
});

export default loadImageForCanvas;
