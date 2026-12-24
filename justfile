# Play at http://localhost:8124
run:
    python3 -m http.server 8124

# Put file versions in index.html. Run this after every change to js or css, before a commit
stamp:
    python3 stamp.py

# Check the syntax of every module, and the file versions
test:
    for f in js/*.js; do node --check --input-type=module < "$f" || exit 1; done
    python3 stamp.py --check
