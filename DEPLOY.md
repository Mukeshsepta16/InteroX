# VPS Deployment

1. Dump local MongoDB:
   `mongodump --db interiox --out ./dump`
2. Copy dump to VPS:
   `scp -r ./dump user@vps:/path/to/InterioX_Complete/dump`
3. Configure `.env` (from `.env.production.example`) and start stack on VPS:
   `docker compose up -d --build`
4. Restore dump into the MongoDB container:
   `docker compose exec -T mongodb mongorestore --db interiox /dump/interiox`
   *(or `docker compose cp ./dump mongodb:/dump && docker compose exec mongodb mongorestore --db interiox /dump/interiox`)*
5. Verify health:
   `curl -fsS https://api.$DOMAIN/health`
