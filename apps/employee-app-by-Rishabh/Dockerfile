# ESS Android PWA — same Expo/RN UI via react-native-web static export
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund

COPY . .

ARG EXPO_PUBLIC_APP_NAME=iConnect+
ENV EXPO_PUBLIC_APP_NAME=$EXPO_PUBLIC_APP_NAME
ENV NODE_ENV=production
ENV EXPO_NO_TELEMETRY=1

# Single-page web export (same screens as iOS/Android via RN Web)
RUN npx expo export --platform web \
  && cp -f public/sw.js public/manifest.webmanifest public/favicon.png public/apple-touch-icon.png dist/ \
  && mkdir -p dist/icons \
  && cp -f public/icons/* dist/icons/ \
  && node -e "const fs=require('fs');const p='dist/index.html';let h=fs.readFileSync(p,'utf8');const tags=['<link rel=\"manifest\" href=\"/manifest.webmanifest\"/>','<link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\" sizes=\"180x180\"/>','<meta name=\"mobile-web-app-capable\" content=\"yes\"/>','<meta name=\"apple-mobile-web-app-capable\" content=\"yes\"/>','<meta name=\"apple-mobile-web-app-title\" content=\"iConnect+\"/>'];for (const t of tags){if(!h.includes(t)) h=h.replace('</head>', t+'\\n</head>');} fs.writeFileSync(p,h); console.log('patched index.html for PWA');"

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 3001
CMD ["nginx", "-g", "daemon off;"]
