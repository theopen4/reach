#!/bin/bash

# Helper script pour tester les builds Docker localement
# Simule exactement ce que fait le CI

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

echo "🐳 Docker Build Helper for Reach"
echo "================================="
echo ""

# Menu
echo "What do you want to do?"
echo ""
echo "1) Build frontend image"
echo "2) Build backend image"
echo "3) Build both images"
echo "4) Run frontend container"
echo "5) Run backend container"
echo "6) Run both containers"
echo "7) Scan images with Trivy"
echo "8) Push to GHCR (requires login)"
echo "9) Clean all images"
echo ""
read -p "Enter choice [1-9]: " choice

# Variables
TAG="${GITHUB_SHA:-local}"
FRONTEND_IMAGE="reach-frontend:$TAG"
BACKEND_IMAGE="reach-backend:$TAG"

case $choice in
    1)
        echo "🏗️  Building frontend image..."
        cd "$PROJECT_ROOT/frontend"
        docker build -t "$FRONTEND_IMAGE" \
            --build-arg NEXT_PUBLIC_API_URL=http://localhost:3001/api \
            .
        echo "✅ Frontend image built: $FRONTEND_IMAGE"
        ;;

    2)
        echo "🏗️  Building backend image..."
        cd "$PROJECT_ROOT/backend"
        docker build -t "$BACKEND_IMAGE" .
        echo "✅ Backend image built: $BACKEND_IMAGE"
        ;;

    3)
        echo "🏗️  Building both images..."

        echo "📦 Building frontend..."
        cd "$PROJECT_ROOT/frontend"
        docker build -t "$FRONTEND_IMAGE" \
            --build-arg NEXT_PUBLIC_API_URL=http://localhost:3001/api \
            .

        echo "📦 Building backend..."
        cd "$PROJECT_ROOT/backend"
        docker build -t "$BACKEND_IMAGE" .

        echo "✅ Both images built successfully!"
        echo "  - $FRONTEND_IMAGE"
        echo "  - $BACKEND_IMAGE"
        ;;

    4)
        echo "🚀 Running frontend container..."
        docker run -d \
            --name reach-frontend-test \
            -p 3000:3000 \
            -e PORT=3000 \
            -e HOSTNAME=0.0.0.0 \
            "$FRONTEND_IMAGE"
        echo "✅ Frontend running on http://localhost:3000"
        echo "Stop with: docker stop reach-frontend-test && docker rm reach-frontend-test"
        ;;

    5)
        echo "🚀 Running backend container..."
        docker run -d \
            --name reach-backend-test \
            -p 3001:3001 \
            -e DATABASE_URL="postgresql://user:pass@host.docker.internal:5432/reach" \
            -e JWT_SECRET="test-secret" \
            -e REDIS_HOST="host.docker.internal" \
            -e REDIS_PORT="6379" \
            "$BACKEND_IMAGE"
        echo "✅ Backend running on http://localhost:3001"
        echo "Stop with: docker stop reach-backend-test && docker rm reach-backend-test"
        ;;

    6)
        echo "🚀 Running both containers..."

        # Start redis if not running
        if ! docker ps | grep -q reach_redis; then
            echo "Starting Redis..."
            cd "$PROJECT_ROOT"
            docker compose up -d redis
        fi

        # Run backend
        docker run -d \
            --name reach-backend-test \
            -p 3001:3001 \
            --network reach_network \
            -e DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@host.docker.internal:5432/reach}" \
            -e JWT_SECRET="${JWT_SECRET:-test-secret}" \
            -e REDIS_HOST="reach_redis" \
            -e REDIS_PORT="6379" \
            "$BACKEND_IMAGE"

        # Run frontend
        docker run -d \
            --name reach-frontend-test \
            -p 3000:3000 \
            --network reach_network \
            "$FRONTEND_IMAGE"

        echo "✅ Both containers running!"
        echo "  - Frontend: http://localhost:3000"
        echo "  - Backend:  http://localhost:3001"
        echo ""
        echo "Stop with:"
        echo "  docker stop reach-frontend-test reach-backend-test"
        echo "  docker rm reach-frontend-test reach-backend-test"
        ;;

    7)
        echo "🔍 Scanning images with Trivy..."

        if ! command -v trivy &> /dev/null; then
            echo "❌ Trivy not installed."
            echo "Install with:"
            echo "  # macOS"
            echo "  brew install aquasecurity/trivy/trivy"
            echo ""
            echo "  # Linux"
            echo "  wget -qO - https://aquasecurity.github.io/trivy-repo/deb/public.key | sudo apt-key add -"
            echo "  echo 'deb https://aquasecurity.github.io/trivy-repo/deb $(lsb_release -sc) main' | sudo tee -a /etc/apt/sources.list.d/trivy.list"
            echo "  sudo apt-get update && sudo apt-get install trivy"
            exit 1
        fi

        echo "📦 Scanning frontend image..."
        trivy image --severity HIGH,CRITICAL "$FRONTEND_IMAGE"

        echo ""
        echo "📦 Scanning backend image..."
        trivy image --severity HIGH,CRITICAL "$BACKEND_IMAGE"

        echo "✅ Scan complete!"
        ;;

    8)
        echo "📤 Pushing to GHCR..."

        read -p "Enter your GitHub username: " GITHUB_USER

        if [ -z "$GITHUB_USER" ]; then
            echo "❌ Username required"
            exit 1
        fi

        echo "Tagging images..."
        docker tag "$FRONTEND_IMAGE" "ghcr.io/$GITHUB_USER/reach/frontend:$TAG"
        docker tag "$BACKEND_IMAGE" "ghcr.io/$GITHUB_USER/reach/backend:$TAG"

        echo "Pushing to GHCR..."
        docker push "ghcr.io/$GITHUB_USER/reach/frontend:$TAG"
        docker push "ghcr.io/$GITHUB_USER/reach/backend:$TAG"

        echo "✅ Images pushed successfully!"
        echo "  - ghcr.io/$GITHUB_USER/reach/frontend:$TAG"
        echo "  - ghcr.io/$GITHUB_USER/reach/backend:$TAG"
        ;;

    9)
        echo "🧹 Cleaning all reach images..."
        docker images | grep reach | awk '{print $3}' | xargs -r docker rmi -f
        echo "✅ All reach images removed"
        ;;

    *)
        echo "❌ Invalid choice"
        exit 1
        ;;
esac

echo ""
echo "✅ Done!"
