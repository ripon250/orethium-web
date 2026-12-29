// Only the QR encoder method used by the offline browser client.
declare module 'qrcode' {
  const QRCode: {
    toDataURL(data:string,options:{
      width:number; margin:number; errorCorrectionLevel:'M';
      color:{dark:string;light:string};
    }):Promise<string>;
  };
  export default QRCode;
}
