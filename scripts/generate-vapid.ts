import webpush from "web-push";

const keys = webpush.generateVAPIDKeys();

console.log("Agregá esto a .env y Vercel:\n");
console.log(`VAPID_PUBLIC_KEY="${keys.publicKey}"`);
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY="${keys.publicKey}"`);
console.log(`VAPID_PRIVATE_KEY="${keys.privateKey}"`);
console.log(`VAPID_SUBJECT="mailto:soporte@tudominio.com"`);
