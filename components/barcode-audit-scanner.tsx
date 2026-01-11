"use client"

import { useState, useEffect, useRef } from "react"
import { supabase } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Camera, Scan, Package, CheckCircle2, AlertCircle, Search, Keyboard, X } from "lucide-react"
import { formatINR } from "@/lib/currency"

interface BarcodeAuditScannerProps {
  auditSessionId: string
  onProductScanned?: (productId: string, physicalQty: number) => void
}

export function BarcodeAuditScanner({ auditSessionId, onProductScanned }: BarcodeAuditScannerProps) {
  const [isScanning, setIsScanning] = useState(false)
  const [manualMode, setManualMode] = useState(false)
  const [cameraMode, setCameraMode] = useState(false)
  const [scannedProduct, setScannedProduct] = useState<any>(null)
  const [physicalQty, setPhysicalQty] = useState("")
  const [manualBarcode, setManualBarcode] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const barcodeInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Auto-focus barcode input when in scanning mode
  useEffect(() => {
    if (isScanning && !cameraMode && barcodeInputRef.current) {
      barcodeInputRef.current.focus()
    }
  }, [isScanning, cameraMode])

  // Start/stop camera when camera mode changes
  useEffect(() => {
    if (cameraMode) {
      startCameraScanning()
    } else {
      stopCamera()
    }
    return () => {
      stopCamera()
    }
  }, [cameraMode])

  // Barcode detection loop when camera is active
  useEffect(() => {
    if (!cameraMode || !videoRef.current || !canvasRef.current) return

    let animationFrameId: number
    const detectBarcode = async () => {
      if (!videoRef.current || !canvasRef.current || !cameraMode) return

      const canvas = canvasRef.current
      const video = videoRef.current
      const context = canvas.getContext("2d")

      if (!context || video.readyState !== video.HAVE_ENOUGH_DATA) {
        animationFrameId = requestAnimationFrame(detectBarcode)
        return
      }

      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      context.drawImage(video, 0, 0, canvas.width, canvas.height)

      if ('BarcodeDetector' in window) {
        try {
          const barcodeDetector = new (window as any).BarcodeDetector({
            formats: ['code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e']
          })
          const barcodes = await barcodeDetector.detect(canvas)
          
          if (barcodes.length > 0) {
            const detectedCode = barcodes[0].rawValue
            handleBarcodeInput(detectedCode)
            setCameraMode(false)
            return
          }
        } catch (err) {
          console.error("Barcode detection error:", err)
        }
      }

      animationFrameId = requestAnimationFrame(detectBarcode)
    }

    detectBarcode()

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId)
      }
    }
  }, [cameraMode])

  // Start camera scanning
  const startCameraScanning = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      })
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        setCameraStream(stream)
        await videoRef.current.play()
      }
    } catch (err) {
      console.error("Camera error:", err)
      setError("Camera access denied. Please allow camera access or use manual entry.")
      setCameraMode(false)
      setManualMode(true)
    }
  }

  // Stop camera
  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop())
      setCameraStream(null)
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }

  // Handle barcode scan from scanner or keyboard input
  const handleBarcodeInput = async (barcode: string) => {
    if (!barcode.trim()) return

    setIsLoading(true)
    setError(null)

    try {
      const { data: product, error: productError } = await supabase
        .from("products")
        .select("*")
        .eq("product_code", barcode)
        .single()

      if (productError || !product) {
        setError(`Product not found with barcode: ${barcode}`)
        setIsLoading(false)
        return
      }

      const { data: auditItem, error: auditError } = await supabase
        .from("audit_session_items")
        .select("*")
        .eq("session_id", auditSessionId)
        .eq("product_id", product.id)
        .single()

      if (auditError) {
        setError("Failed to load audit data for this product")
        setIsLoading(false)
        return
      }

      setScannedProduct({
        ...product,
        audit_item_id: auditItem?.id,
        system_qty: auditItem?.system_qty || 0,
        current_physical_qty: auditItem?.normal_shelf_qty || 0,
      })
      setPhysicalQty(auditItem?.normal_shelf_qty?.toString() || "")
      setIsLoading(false)
    } catch (err: any) {
      setError(err.message || "Failed to find product")
      setIsLoading(false)
    }
  }

  // Handle Enter key press in barcode input
  const handleBarcodeKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleBarcodeInput(manualBarcode)
      setManualBarcode("")
    }
  }

  // Submit physical quantity
  const handleSubmitPhysicalQty = async () => {
    if (!scannedProduct || !physicalQty) {
      setError("Please enter physical quantity")
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const qty = parseFloat(physicalQty)
      
      const { error: updateError } = await supabase
        .from("audit_session_items")
        .update({
          normal_shelf_qty: qty,
          updated_at: new Date().toISOString(),
        })
        .eq("id", scannedProduct.audit_item_id)

      if (updateError) throw updateError

      setSuccess(true)
      
      if (onProductScanned) {
        onProductScanned(scannedProduct.id, qty)
      }

      setTimeout(() => {
        setScannedProduct(null)
        setPhysicalQty("")
        setSuccess(false)
        if (barcodeInputRef.current) {
          barcodeInputRef.current.focus()
        }
      }, 1000)
    } catch (err: any) {
      setError(err.message || "Failed to update physical quantity")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Hidden canvas for barcode detection */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Scan Mode Selection */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {!isScanning ? (
          <>
            <Button
              onClick={() => {
                setIsScanning(true)
                setCameraMode(true)
                setManualMode(false)
              }}
              className="bg-slate-900 hover:bg-slate-800"
            >
              <Camera className="mr-2 h-4 w-4" />
              Use Phone Camera
            </Button>
            <Button
              onClick={() => {
                setIsScanning(true)
                setCameraMode(false)
                setManualMode(false)
              }}
              variant="outline"
            >
              <Scan className="mr-2 h-4 w-4" />
              Barcode Scanner
            </Button>
            <Button
              onClick={() => {
                setIsScanning(true)
                setCameraMode(false)
                setManualMode(true)
              }}
              variant="outline"
            >
              <Keyboard className="mr-2 h-4 w-4" />
              Manual Entry
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            onClick={() => {
              setIsScanning(false)
              setCameraMode(false)
              setManualMode(false)
              stopCamera()
            }}
            className="col-span-full"
          >
            <X className="mr-2 h-4 w-4" />
            Stop Scanning
          </Button>
        )}
      </div>

      {/* Camera Scanner */}
      {isScanning && cameraMode && (
        <div className="p-6 bg-gradient-to-r from-slate-50 to-slate-100 rounded-lg border border-slate-300">
          <div className="text-center mb-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center justify-center gap-2">
              <Camera className="h-5 w-5" />
              Camera Scanner Active
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              Point your phone camera at the product barcode
            </p>
          </div>

          <div className="relative rounded-lg overflow-hidden bg-black">
            <video
              ref={videoRef}
              className="w-full h-auto max-h-96 object-contain"
              playsInline
              muted
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="border-2 border-slate-400 rounded-lg w-64 h-32 relative">
                <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-slate-600"></div>
                <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-slate-600"></div>
                <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-slate-600"></div>
                <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-slate-600"></div>
              </div>
            </div>
          </div>

          <p className="text-center text-sm text-slate-600 mt-4 animate-pulse">
            Scanning for barcode...
          </p>
        </div>
      )}

      {/* Hardware Scanner Input */}
      {isScanning && !cameraMode && !manualMode && (
        <div className="p-6 bg-green-50 rounded-lg border-2 border-green-300">
          <div className="text-center mb-4">
            <h3 className="text-lg font-semibold text-green-900 flex items-center justify-center gap-2">
              <Scan className="h-5 w-5" />
              Hardware Barcode Scanner
            </h3>
            <p className="text-sm text-green-700 mt-1">
              Scan a barcode using your hardware scanner (input will be captured automatically)
            </p>
          </div>
          <Input
            ref={barcodeInputRef}
            type="text"
            placeholder="Waiting for barcode scan..."
            value={manualBarcode}
            onChange={(e) => setManualBarcode(e.target.value)}
            onKeyPress={handleBarcodeKeyPress}
            className="text-center text-lg font-mono"
            autoFocus
          />
        </div>
      )}

      {/* Manual Entry */}
      {isScanning && manualMode && (
        <div className="p-6 bg-yellow-50 rounded-lg border-2 border-yellow-300">
          <div className="text-center mb-4">
            <h3 className="text-lg font-semibold text-yellow-900 flex items-center justify-center gap-2">
              <Keyboard className="h-5 w-5" />
              Manual Barcode Entry
            </h3>
            <p className="text-sm text-yellow-700 mt-1">
              Type the product code manually
            </p>
          </div>
          <div className="flex gap-2">
            <Input
              ref={barcodeInputRef}
              type="text"
              placeholder="Enter product code..."
              value={manualBarcode}
              onChange={(e) => setManualBarcode(e.target.value)}
              onKeyPress={handleBarcodeKeyPress}
              className="text-center text-lg font-mono"
              autoFocus
            />
            <Button
              onClick={() => {
                handleBarcodeInput(manualBarcode)
                setManualBarcode("")
              }}
              disabled={!manualBarcode.trim()}
            >
              <Search className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-red-600" />
          <span className="text-red-700">{error}</span>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-sm text-slate-600 mt-2">Processing...</p>
        </div>
      )}

      {/* Product Dialog */}
      <Dialog open={!!scannedProduct} onOpenChange={(open) => !open && setScannedProduct(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-slate-600" />
              {success ? "Saved!" : "Enter Physical Quantity"}
            </DialogTitle>
            <DialogDescription>
              {scannedProduct?.product_name}
            </DialogDescription>
          </DialogHeader>

          {scannedProduct && (
            <div className="space-y-4">
              <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-600">Product Code:</span>
                  <span className="font-mono font-medium">{scannedProduct.product_code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">System Qty:</span>
                  <Badge variant="secondary">{scannedProduct.system_qty}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">DP:</span>
                  <span className="font-medium">{formatINR(scannedProduct.distributor_price || 0)}</span>
                </div>
              </div>

              {!success && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="physical-qty" className="text-lg font-semibold">
                      Physical Quantity (Actual Count):
                    </Label>
                    <Input
                      id="physical-qty"
                      type="number"
                      step="0.01"
                      value={physicalQty}
                      onChange={(e) => setPhysicalQty(e.target.value)}
                      placeholder="Enter counted quantity..."
                      className="text-2xl h-14 text-center font-bold"
                      autoFocus
                    />
                  </div>

                  <Button
                    onClick={handleSubmitPhysicalQty}
                    disabled={!physicalQty || isLoading}
                    className="w-full h-12 text-lg bg-green-600 hover:bg-green-700"
                  >
                    <CheckCircle2 className="mr-2 h-5 w-5" />
                    Save & Next
                  </Button>
                </>
              )}

              {success && (
                <div className="text-center py-4">
                  <CheckCircle2 className="h-16 w-16 text-green-600 mx-auto mb-2" />
                  <p className="text-lg font-semibold text-green-700">Quantity Saved!</p>
                  <p className="text-sm text-slate-500">Ready for next scan...</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
