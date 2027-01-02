import { Button, Dialog, DialogContent, DialogTitle } from "../ui/components";
import {
  Camera,
  CameraOff,
  ImageIcon,
  Loader2,
  RefreshCcw,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { WebCamera } from "./WebCamera";
import type { FacingMode, WebCameraHandler } from "./WebCamera";

interface Image {
  url: string;
  file: File;
}

export function ImageCaptureDialogDesktop({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: () => void;
}) {
  const [images, setImages] = useState<Image[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [facingMode, setFacingMode] = useState<FacingMode>("environment");
  const [cameraError, setCameraError] = useState(false);

  const cameraRef = useRef<WebCameraHandler>(null);

  /**
   * Removes an image from the gallery based on its index.
   * @param index The index of the image to be deleted.
   */

  const deleteImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  /**
   * Handles the save operation. It simulates an asynchronous upload process.
   * In a real application, this is where you would perform an API call.
   */


 const handleSave = async () => {
  if (images.length === 0) return;

  setIsSaving(true);

  try {
    const savedImages = await Promise.all(
      images.map(
        (image) =>
          new Promise<{
            id: string;
            text: string;
            confidence: number;
            source: "tesseract";
            timestamp: number;
            imageData: string;
            kind: "image";
          }>((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = () => {
              resolve({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                text: "",
                confidence: 0,
                source: "tesseract",
                timestamp: Date.now(),
                imageData: reader.result as string,
                kind: "image",
              });
            };

            reader.onerror = reject;
            reader.readAsDataURL(image.file);
          })
      )
    );

    const existing = JSON.parse(
      localStorage.getItem("scribelens:history") || "[]"
    );

    localStorage.setItem(
      "scribelens:history",
      JSON.stringify([...savedImages, ...existing].slice(0, 50))
    );

    window.dispatchEvent(new Event("scribelens-history-updated"));

    images.forEach(image => URL.revokeObjectURL(image.url));
    setImages([]);
    cameraRef.current?.stop();
    onOpenChange();

  } catch (error) {
    console.error("Failed to save images:", error);
    window.alert(
      "Unable to save images. Browser storage may be full. Please try again."
    );
  } finally {
    setIsSaving(false);
  }
};

  /**
   * Handles the dialog close action. It prompts the user for confirmation
   * if there are unsaved images to prevent data loss.
   */
  const handleClose = () => {
    if (isSaving) return;
    cameraRef.current?.stop();
    images.forEach(image => URL.revokeObjectURL(image.url));
    setImages([]);
    setCameraError(false);
    onOpenChange();
  };

  /**
   * Captures an image from the webcam and adds it to the gallery.
   */
  const handleCapture = async () => {
    if (!cameraRef.current) return;
    try {
      const file = await cameraRef.current.capture();
      if (file) {
        const url = URL.createObjectURL(file);
        setImages((prev) => [...prev, { url, file }]);
      }
    } catch (error) {
      console.error("Capture error:", error);
    }
  };

  /**
   * Switches the camera between front-facing ('user') and back-facing ('environment').
   */
  const handleCameraSwitch = async () => {
    if (!cameraRef.current) return;
    try {
      const newMode = facingMode === "user" ? "environment" : "user";
      await cameraRef.current.switch(newMode);
      setFacingMode(newMode);
    } catch (error) {
      console.error("Camera switch error:", error);
    }
  };

      return (
        <Dialog
     open={Boolean(open)}
     onOpenChange={(value) => {
       if (!value) {
        handleClose();
      }
    }}
   >
      <DialogTitle />
      <DialogContent className="p-0 border-0 !max-w-6xl !w-full h-[600px] max-h-[90vh] rounded-2xl overflow-hidden bg-slate-900/95 backdrop-blur-sm [&>button:last-child]:hidden">
        <div className="relative w-full h-full flex flex-col sm:flex-row overflow-hidden">
          {/* Camera Section */}
          <div className="flex-1 bg-slate-900 flex flex-col min-h-0 sm:min-h-full relative">
            {cameraError ? (
              <div className="flex flex-col items-center justify-center w-full h-full text-white/50">
                <CameraOff className="w-12 h-12 mb-4" />
                <p>Camera not available or permission denied.</p>
                <p className="text-sm">Please check your camera settings.</p>
              </div>
            ) : (
              <WebCamera
                ref={cameraRef}
                className="w-full h-full object-cover"
                style={{ backgroundColor: "black" }}
                videoClassName="rounded-lg"
                videoStyle={{ objectFit: "cover" }}
                captureMode="back"
                captureType="jpeg"
                captureQuality={0.8}
                getFileName={() => `capture-${Date.now()}.jpeg`}
                onError={(err) => {
                  console.error("Camera error:", err);
                  setCameraError(true);
                }}
              />
            )}

            {/* Capture Controls */}
            {!cameraError && (
              <div className="absolute inset-x-0 bottom-0 pb-4 flex items-center justify-center gap-3">
                <Button
                  onClick={handleCapture}
                  disabled={isSaving}
                  aria-label="Capture image"
                  className="w-16 h-16 rounded-full bg-white hover:bg-slate-100 border-4 border-slate-200 shadow-xl transition-all duration-200 hover:scale-105 cursor-pointer"
                >
                  <Camera className="w-6 h-6 text-slate-700" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleCameraSwitch}
                  disabled={isSaving}
                  aria-label="Switch camera"
                  className="w-12 h-12 bg-white/90 hover:bg-white backdrop-blur-sm border-slate-200 shadow-lg cursor-pointer"
                >
                  <RefreshCcw
                    className={`w-4 h-4 text-slate-700 transition-transform duration-300 ${
                      facingMode === "user" ? "rotate-180" : "rotate-0"
                    }`}
                  />
                </Button>
              </div>
            )}
          </div>

          {/* Gallery Section */}
          <div className="w-full sm:w-72 md:w-80 max-h-screen bg-slate-50 border-t sm:border-t-0 sm:border-l border-slate-200 flex flex-col">
            {/* Header */}
            <div className="p-4 border-b border-slate-200 flex-shrink-0 bg-white">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />
                <h3 className="font-semibold text-sm sm:text-base">Gallery</h3>
                <span className="ml-auto text-xs sm:text-sm">
                  {images.length} {images.length === 1 ? "image" : "images"}
                </span>
              </div>
            </div>

            {/* Scrollable grid */}
            <div className="flex-grow overflow-y-auto p-3 sm:p-4 min-h-0">
              {images.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full">
                  <ImageIcon className="w-8 h-8 sm:w-12 sm:h-12 mb-2" />
                  <p className="text-xs sm:text-sm text-slate-500">
                    No images captured yet
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-3 gap-2 sm:gap-3">
                  {images.map((image, index) => (
                    <div key={index} className="relative group">
                      <div className="aspect-square rounded-lg overflow-hidden border-2 border-slate-200 hover:border-blue-300 transition-colors shadow-sm">
                        <img
                          src={image.url || "/placeholder.svg"}
                          alt={`Captured ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <button
                        onClick={() => deleteImage(index)}
                        aria-label={`Delete image ${index + 1}`}
                        className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 shadow-lg cursor-pointer"
                      >
                        <X className="w-2 h-2 sm:w-3 sm:h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* footer buttons */}
            <div className="sticky bottom-0 bg-white p-3 sm:p-4 border-t border-slate-200 flex gap-2 flex-none">
              <Button
                variant="outline"
                type="button"
                onClick={handleClose}
                disabled={isSaving}
                className="flex-1 border-slate-300 text-slate-700 hover:bg-slate-50 font-medium bg-transparent cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={images.length === 0 || isSaving}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-sm sm:text-base py-2 sm:py-3 cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    Save
                    {images.length > 0 && `(${images.length})`}
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Loading Overlay */}
          {isSaving && (
            <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center z-50">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xl flex flex-col items-center gap-3 sm:gap-4 mx-4">
                <Loader2 className="w-8 h-8 sm:w-10 sm:h-10 animate-spin text-blue-600" />
                <p className="text-lg font-semibold text-slate-900 mb-">
                  Saving images...
                </p>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default ImageCaptureDialogDesktop;
