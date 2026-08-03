#!/bin/bash

echo "Starting Authentication System..."
echo ""
echo "Building and starting Docker containers..."

docker-compose up --build

echo ""
echo "Services started:"
echo "- Frontend: http://localhost:3000"
echo "- Backend API: http://localhost:5000"
echo "- PostgreSQL: localhost:5432"
echo ""
echo "Default admin credentials:"
echo "  Username: admin"
echo "  Password: admin123"
