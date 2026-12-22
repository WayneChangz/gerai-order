import { QRCodeSVG } from 'qrcode.react';
/** QR contoh untuk demo. Bukan QR bayaran sebenar. */
export const DemoQr = () => <div className="relative"><QRCodeSVG value="Ini QR contoh, bukan QR bayaran" className="h-auto w-full opacity-40" size={216} /><span className="sign absolute inset-0 m-auto h-fit w-fit bg-white px-3 py-1 text-2xl text-merah">QR contoh</span></div>;
