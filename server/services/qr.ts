import QRCode from 'qrcode';

export async function generateIntakeQr(url: string): Promise<{
  pngDataUrl: string;
  svg: string;
}> {
  const [pngDataUrl, svg] = await Promise.all([
    QRCode.toDataURL(url, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 512,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    }),
    QRCode.toString(url, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    }),
  ]);

  return { pngDataUrl, svg };
}
