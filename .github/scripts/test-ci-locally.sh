#!/bin/bash

# Script pour tester le pipeline CI localement avec 'act'
# Installation de act : https://github.com/nektos/act

set -e

echo "🔍 Testing GitHub Actions pipeline locally with 'act'..."
echo ""

# Vérifier si act est installé
if ! command -v act &> /dev/null; then
    echo "❌ 'act' is not installed."
    echo ""
    echo "Install it with:"
    echo "  # macOS"
    echo "  brew install act"
    echo ""
    echo "  # Linux"
    echo "  curl https://raw.githubusercontent.com/nektos/act/master/install.sh | sudo bash"
    echo ""
    exit 1
fi

echo "✅ 'act' found!"
echo ""

# Demander quel job tester
echo "Which job do you want to test?"
echo "1) code-quality"
echo "2) tests"
echo "3) security-scan"
echo "4) dockerfile-lint"
echo "5) All jobs (without Docker build)"
echo ""
read -p "Enter choice [1-5]: " choice

case $choice in
    1)
        echo "🧪 Testing code-quality job..."
        act push -j code-quality
        ;;
    2)
        echo "🧪 Testing tests job..."
        act push -j tests
        ;;
    3)
        echo "🧪 Testing security-scan job..."
        act push -j security-scan
        ;;
    4)
        echo "🧪 Testing dockerfile-lint job..."
        act push -j dockerfile-lint
        ;;
    5)
        echo "🧪 Testing all jobs (excluding Docker build)..."
        act push -j code-quality -j tests -j security-scan -j dockerfile-lint
        ;;
    *)
        echo "❌ Invalid choice"
        exit 1
        ;;
esac

echo ""
echo "✅ Local CI test completed!"
