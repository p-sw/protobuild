#!/bin/bash
bun link && cd plugins && find . -maxdepth 1 -type d \( ! -name . \) -exec bash -c "cd '{}' && bun link" \;
