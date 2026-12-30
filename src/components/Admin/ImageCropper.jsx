import { useCallback, useEffect, useRef, useState } from "react";
import ReactCrop, {
    centerCrop,
    convertToPixelCrop,
    makeAspectCrop
} from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import {
    FiCheck,
    FiMove,
    FiRefreshCw,
    FiRotateCcw,
    FiRotateCw,
    FiX
} from "react-icons/fi";
import { toast } from "sonner";
import {
    isRemoteHttpImage,
    loadImageForCanvas
} from "../../utils/loadImageForCanvas";

const ASPECT_PRESETS = [
    { label: "Free", value: null },
    { label: "1:1 Square", value: 1 },
    { label: "4:5 Portrait", value: 4 / 5 },
    { label: "3:4 Portrait", value: 3 / 4 },
    { label: "9:16 Story", value: 9 / 16 },
    { label: "16:9 Landscape", value: 16 / 9 }
];

const getInitialCrop = (imageElement, aspect) => {
    const width = imageElement.clientWidth;
    const height = imageElement.clientHeight;

    if (!width || !height) return undefined;

    if (aspect) {
        return centerCrop(
            makeAspectCrop({ unit: "%", width: 80 }, aspect, width, height),
            width,
            height
        );
    }

    return centerCrop(
        { unit: "%", width: 80, height: 80 },
        width,
        height
    );
};

const rotateImageToUrl = (imageElement, degrees) => new Promise((resolve, reject) => {
    const swapsDimensions = degrees % 180 !== 0;
    const canvas = document.createElement("canvas");
    canvas.width = swapsDimensions ? imageElement.naturalHeight : imageElement.naturalWidth;
    canvas.height = swapsDimensions ? imageElement.naturalWidth : imageElement.naturalHeight;

    const context = canvas.getContext("2d");
    if (!context) {
        reject(new Error("Image rotation is unavailable in this browser."));
        return;
    }

    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate((degrees * Math.PI) / 180);
    context.drawImage(
        imageElement,
        -imageElement.naturalWidth / 2,
        -imageElement.naturalHeight / 2
    );
    canvas.toBlob((blob) => {
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) {
            reject(new Error("Unable to prepare the rotated image."));
            return;
        }
        resolve(URL.createObjectURL(blob));
    }, "image/png");
});

const canvasToDataUrl = (canvas) => new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
        if (!blob) {
            reject(new Error("Unable to create the cropped image."));
            return;
        }

        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Unable to prepare the cropped image."));
        reader.readAsDataURL(blob);
    }, "image/png");
});

const ImageCropper = ({ image, onCropComplete, onClose }) => {
    const [displayImage, setDisplayImage] = useState(image);
    const [crop, setCrop] = useState();
    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [aspect, setAspect] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [isProcessing, setIsProcessing] = useState(false);
    const [isRotating, setIsRotating] = useState(false);
    const imageRef = useRef(null);
    const originalImageRef = useRef(null);
    const cropPreviewRef = useRef(null);
    const rotatedUrlRef = useRef(null);
    const objectUrlsRef = useRef(new Set());
    const pendingRevokeUrlsRef = useRef(new Set());

    useEffect(() => {
        let cancelled = false;
        setIsLoading(true);
        setLoadError("");
        setDisplayImage(image);
        setCrop(undefined);
        setZoom(1);
        setRotation(0);
        setAspect(null);

        loadImageForCanvas(image).then((source) => {
            if (cancelled) return;
            originalImageRef.current = source;
            setIsLoading(false);
        }).catch((error) => {
            if (cancelled) return;
            setLoadError(error.message || "This image could not be opened. Please choose a valid image file.");
            setIsLoading(false);
        });

        return () => {
            cancelled = true;
            originalImageRef.current = null;
            objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
            objectUrlsRef.current.clear();
            pendingRevokeUrlsRef.current.clear();
            rotatedUrlRef.current = null;
        };
    }, [image]);

    const handleImageLoad = (event) => {
        const loadedImage = event.currentTarget;
        setCrop(getInitialCrop(loadedImage, aspect));
        setIsLoading(false);
        setLoadError("");

        pendingRevokeUrlsRef.current.forEach((url) => {
            URL.revokeObjectURL(url);
            objectUrlsRef.current.delete(url);
        });
        pendingRevokeUrlsRef.current.clear();
    };

    const handleAspectChange = (event) => {
        const selected = event.target.value;
        const nextAspect = selected === "free" ? null : Number(selected);
        setAspect(nextAspect);
        if (imageRef.current) {
            setCrop(getInitialCrop(imageRef.current, nextAspect));
        }
    };

    const handleRotate = async (direction) => {
        const source = originalImageRef.current;
        if (!source || isRotating) return;

        const nextRotation = (rotation + direction + 360) % 360;
        setIsRotating(true);

        try {
            if (nextRotation === 0) {
                if (rotatedUrlRef.current) {
                    pendingRevokeUrlsRef.current.add(rotatedUrlRef.current);
                }
                rotatedUrlRef.current = null;
                setDisplayImage(image);
            } else {
                const nextUrl = await rotateImageToUrl(source, nextRotation);
                if (rotatedUrlRef.current) {
                    pendingRevokeUrlsRef.current.add(rotatedUrlRef.current);
                }
                rotatedUrlRef.current = nextUrl;
                objectUrlsRef.current.add(nextUrl);
                setDisplayImage(nextUrl);
            }

            setRotation(nextRotation);
            setCrop(undefined);
        } catch (error) {
            toast.error(error.message || "Unable to rotate this image.");
        } finally {
            setIsRotating(false);
        }
    };

    const handleReset = () => {
        setZoom(1);
        setAspect(null);

        if (rotation !== 0) {
            if (rotatedUrlRef.current) {
                pendingRevokeUrlsRef.current.add(rotatedUrlRef.current);
            }
            rotatedUrlRef.current = null;
            setRotation(0);
            setCrop(undefined);
            setDisplayImage(image);
        } else if (imageRef.current) {
            setCrop(getInitialCrop(imageRef.current, null));
        }
        toast.info("Crop settings reset.");
    };

    const drawCropPreview = useCallback((nextCrop) => {
        const previewCanvas = cropPreviewRef.current;
        const currentImage = imageRef.current;
        const imageRect = currentImage?.getBoundingClientRect();
        if (!previewCanvas || !currentImage || !nextCrop || !imageRect?.width || !imageRect?.height) {
            return;
        }

        const pixelCrop = convertToPixelCrop(nextCrop, imageRect.width, imageRect.height);
        const scaleX = currentImage.naturalWidth / imageRect.width;
        const scaleY = currentImage.naturalHeight / imageRect.height;
        const sourceX = pixelCrop.x * scaleX;
        const sourceY = pixelCrop.y * scaleY;
        const sourceWidth = pixelCrop.width * scaleX;
        const sourceHeight = pixelCrop.height * scaleY;
        if (!sourceWidth || !sourceHeight) return;

        const previewScale = Math.min(240 / sourceWidth, 160 / sourceHeight, 1);
        previewCanvas.width = Math.max(1, Math.round(sourceWidth * previewScale));
        previewCanvas.height = Math.max(1, Math.round(sourceHeight * previewScale));
        const context = previewCanvas.getContext("2d");
        if (!context) return;
        context.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
        context.drawImage(
            currentImage,
            sourceX,
            sourceY,
            sourceWidth,
            sourceHeight,
            0,
            0,
            previewCanvas.width,
            previewCanvas.height
        );
    }, []);

    useEffect(() => {
        drawCropPreview(crop);
    }, [crop, displayImage, zoom, rotation, drawCropPreview]);

    const handleApplyCrop = async () => {
        const currentImage = imageRef.current;
        const imageRect = currentImage?.getBoundingClientRect();
        if (!currentImage || !crop || !imageRect?.width || !imageRect?.height) {
            toast.error("Choose a crop area before applying.");
            return;
        }

        setIsProcessing(true);
        try {
            const pixelCrop = convertToPixelCrop(crop, imageRect.width, imageRect.height);
            const scaleX = currentImage.naturalWidth / imageRect.width;
            const scaleY = currentImage.naturalHeight / imageRect.height;
            const sourceX = Math.max(0, Math.floor(pixelCrop.x * scaleX));
            const sourceY = Math.max(0, Math.floor(pixelCrop.y * scaleY));
            const sourceWidth = Math.min(
                currentImage.naturalWidth - sourceX,
                Math.ceil(pixelCrop.width * scaleX)
            );
            const sourceHeight = Math.min(
                currentImage.naturalHeight - sourceY,
                Math.ceil(pixelCrop.height * scaleY)
            );

            if (!sourceWidth || !sourceHeight || sourceWidth > 32767 || sourceHeight > 32767) {
                throw new Error("The selected crop is too large for this browser to process.");
            }

            const canvas = document.createElement("canvas");
            canvas.width = sourceWidth;
            canvas.height = sourceHeight;
            const context = canvas.getContext("2d", { alpha: true });
            if (!context) throw new Error("Image cropping is unavailable in this browser.");
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = "high";
            context.drawImage(
                currentImage,
                sourceX,
                sourceY,
                sourceWidth,
                sourceHeight,
                0,
                0,
                sourceWidth,
                sourceHeight
            );

            let croppedImage;
            try {
                croppedImage = await canvasToDataUrl(canvas);
            } finally {
                canvas.width = 0;
                canvas.height = 0;
            }
            onCropComplete(croppedImage);
            toast.success("Crop applied. Preparing image for upload.");
            onClose();
        } catch (error) {
            console.error("Crop error:", error);
            toast.error(error.message || "Failed to crop image. Please try again.");
        } finally {
            setIsProcessing(false);
        }
    };

    const handleSkipCrop = () => {
        if (isProcessing) return;
        onCropComplete(image);
        onClose();
    };

    if (isLoading) {
        return (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 p-4">
                <div className="rounded-xl bg-white p-8 text-center">
                    <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-b-2 border-blue-600" />
                    <p className="text-gray-700">Preparing image...</p>
                </div>
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 p-4">
                <div className="max-w-md rounded-xl bg-white p-6 text-center">
                    <p className="mb-5 text-gray-700">{loadError}</p>
                    <button onClick={onClose} className="rounded-lg bg-gray-800 px-5 py-2 text-white">
                        Close
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 p-2 sm:p-4">
            <style>{`
                @media (pointer: coarse) {
                            .zamed-image-crop .ord-n,
                            .zamed-image-crop .ord-e,
                            .zamed-image-crop .ord-s,
                            .zamed-image-crop .ord-w { display: block; }
                }
            `}</style>
            <section className="flex h-[94dvh] max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
                <header className="flex shrink-0 items-center justify-between border-b px-4 py-3 sm:px-6">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900 sm:text-xl">Crop image</h2>
                        <p className="text-xs text-gray-500 sm:text-sm">
                            Drag the crop area to move it. Use its edges or corners to resize.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close image cropper"
                        className="rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                    >
                        <FiX size={22} />
                    </button>
                </header>

                <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-b bg-gray-50 p-3">
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                        Aspect ratio
                        <select
                            value={aspect ?? "free"}
                            onChange={handleAspectChange}
                            className="rounded-md border border-gray-300 bg-white px-3 py-2"
                        >
                            {ASPECT_PRESETS.map((preset) => (
                                <option
                                    key={preset.label}
                                    value={preset.value ?? "free"}
                                >
                                    {preset.label}
                                </option>
                            ))}
                        </select>
                    </label>

                    <div className="flex min-w-[220px] items-center gap-2 rounded-md border border-gray-200 bg-white px-3 py-1.5">
                        <span className="text-xs text-gray-600">Zoom</span>
                        <input
                            type="range"
                            min="0.5"
                            max="3"
                            step="0.05"
                            value={zoom}
                            onChange={(event) => setZoom(Number(event.target.value))}
                            aria-label="Zoom image"
                            className="min-w-0 flex-1 accent-blue-600"
                        />
                        <span className="w-10 text-right text-xs tabular-nums text-gray-600">
                            {Math.round(zoom * 100)}%
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={() => handleRotate(-90)}
                        disabled={isRotating}
                        title="Rotate left"
                        className="rounded-md border bg-white p-2 text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                    >
                        <FiRotateCcw size={18} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleRotate(90)}
                        disabled={isRotating}
                        title="Rotate right"
                        className="rounded-md border bg-white p-2 text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                    >
                        <FiRotateCw size={18} />
                    </button>
                    <button
                        type="button"
                        onClick={handleReset}
                        className="flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
                    >
                        <FiRefreshCw size={16} /> Reset
                    </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
                        <div className="flex min-h-[280px] items-center justify-center overflow-auto rounded-lg bg-gray-900 p-3 sm:min-h-[380px] sm:p-5">
                            <div
                                className="inline-block shrink-0 transition-transform duration-150"
                                style={{ transform: `scale(${zoom})`, transformOrigin: "center" }}
                            >
                                <ReactCrop
                                    crop={crop}
                                    aspect={aspect || undefined}
                                    onChange={(_, percentCrop) => setCrop(percentCrop)}
                                    keepSelection
                                    minWidth={24}
                                    minHeight={24}
                                    ruleOfThirds
                                    className="zamed-image-crop"
                                >
                                    <img
                                        ref={imageRef}
                                        crossOrigin={
                                            isRemoteHttpImage(displayImage)
                                                ? "anonymous"
                                                : undefined
                                        }
                                        src={displayImage}
                                        alt="Image crop editing preview"
                                        onLoad={handleImageLoad}
                                        onError={() => {
                                            setLoadError(isRemoteHttpImage(displayImage)
                                                ? "The remote image could not be loaded. Confirm its host allows anonymous CORS access."
                                                : "This image could not be displayed.");
                                            setIsLoading(false);
                                        }}
                                        draggable="false"
                                        style={{ maxHeight: "52vh", maxWidth: "min(78vw, 760px)" }}
                                        className="block h-auto w-auto select-none object-contain"
                                    />
                                </ReactCrop>
                            </div>
                        </div>

                        <aside className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                            <div className="rounded-lg border border-gray-200 p-3">
                                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                    Original
                                </h3>
                                <img
                                    src={image}
                                    alt="Original image"
                                    className="h-28 w-full rounded bg-gray-100 object-contain"
                                />
                                <p className="mt-1 text-center text-xs text-gray-500">
                                    {originalImageRef.current?.naturalWidth || 0} × {originalImageRef.current?.naturalHeight || 0}px
                                </p>
                            </div>
                            <div className="rounded-lg border border-gray-200 p-3">
                                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                                    Crop preview
                                </h3>
                                <div className="flex h-28 items-center justify-center overflow-hidden rounded bg-gray-100">
                                    {crop?.width ? (
                                        <canvas
                                            ref={cropPreviewRef}
                                            className="max-h-full max-w-full object-contain"
                                        />
                                    ) : (
                                        <span className="text-xs text-gray-400">Select an area</span>
                                    )}
                                </div>
                                <p className="mt-1 text-center text-xs text-gray-500">
                                    {crop ? "Updates as you adjust the selection" : "No crop selected"}
                                </p>
                            </div>
                        </aside>
                    </div>
                </div>

                <footer className="flex shrink-0 flex-col gap-3 border-t bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <p className="flex items-center gap-2 text-xs text-gray-500">
                        <FiMove size={15} />
                        {rotation}° rotation · Free crop lets width and height adjust independently
                    </p>
                    <div className="flex flex-col-reverse gap-2 sm:flex-row">
                        <button
                            type="button"
                            onClick={handleSkipCrop}
                            disabled={isProcessing || isRotating}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        >
                            Skip crop
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isProcessing}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleApplyCrop}
                            disabled={isProcessing || isRotating || !crop}
                            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isProcessing ? "Applying..." : <><FiCheck size={18} /> Apply crop</>}
                        </button>
                    </div>
                </footer>
            </section>
        </div>
    );
};

export default ImageCropper;
