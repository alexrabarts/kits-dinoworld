# Play at http://localhost:8124
run:
    python3 -m http.server 8124

# Check the syntax of every module
test:
    for f in js/*.js; do node --check --input-type=module < "$f" || exit 1; done
