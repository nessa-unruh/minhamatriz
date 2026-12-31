# syntax=docker/dockerfile:1

# ---------- build ----------
FROM node:20-alpine AS build
WORKDIR /app

# Dependências primeiro (cache de camada)
COPY package.json package-lock.json ./
RUN npm ci

# Código-fonte
COPY . .

# Configuração de build (todas opcionais — defaults apontam para produção)
# VITE_BASE: caminho base do app (ex.: "/" para domínio raiz, "/app/" para subpasta)
# VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY: chaves públicas do Supabase
ARG VITE_BASE=/
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_APP_ENV=production
ARG VITE_FLAG_MEDITATION_CUSTOM=false
ENV VITE_BASE=$VITE_BASE \
    VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY \
    VITE_APP_ENV=$VITE_APP_ENV \
    VITE_FLAG_MEDITATION_CUSTOM=$VITE_FLAG_MEDITATION_CUSTOM

RUN npm run build

# ---------- runtime ----------
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
