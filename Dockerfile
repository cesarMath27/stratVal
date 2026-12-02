# stratVal Utility Lab. The licensed GRID data is NOT in this image: mount your clone of the starter repo at /stl-data.
FROM python:3.14-slim
WORKDIR /app
COPY build_data.py server.py ./
COPY web ./web
ENV STL_DATA_DIR=/stl-data HOST=0.0.0.0 PORT=8787 PYTHONUNBUFFERED=1
EXPOSE 8787
# Build the derived data once (into the data/ volume), then serve.
CMD ["sh", "-c", "[ -f data/index.json ] || python build_data.py; python server.py"]
