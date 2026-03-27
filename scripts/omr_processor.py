#!/usr/bin/env python3
"""
OMR Processor - With row interpolation for perfect alignment
"""

import sys
import json
import cv2
import numpy as np

def get_fill_ratio(gray, x, y, r):
    """Get darkness ratio of a circular region (0=white, 1=black)"""
    h, w = gray.shape[:2]
    x, y, r = int(x), int(y), max(1, int(r))
    
    x = max(r, min(w - r - 1, x))
    y = max(r, min(h - r - 1, y))
    
    mask = np.zeros(gray.shape, dtype=np.uint8)
    cv2.circle(mask, (x, y), r, 255, -1)
    
    pixels = gray[mask == 255]
    if len(pixels) == 0:
        return 0.0
    
    return 1.0 - np.mean(pixels) / 255.0


def process(input_path, output_path, settings):
    img = cv2.imread(input_path)
    if img is None:
        return {"success": False, "error": "Cannot load image"}
    
    img_h, img_w = img.shape[:2]
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    
    # Get settings (frontend uses camelCase)
    rect = settings['rect']
    rect_x = int(rect['x'])
    rect_y = int(rect['y'])
    rect_w = int(rect['w'])
    rect_h = int(rect['h'])
    
    cols = [int(c) for c in settings['cols']]
    opt_gap = int(settings['optGap'])
    start_y = int(settings['startY'])
    end_y = int(settings.get('endY', start_y + 44 * 17))
    bubble_r = int(settings['bubbleR'])
    
    QUESTIONS_PER_COL = 45
    NUM_COLS = len(cols)
    
    answers = {}
    stats = {"answered": 0, "unanswered": 0, "invalid": 0}
    
    FILL_THRESHOLD = 0.30
    
    # Helper to get Y position with interpolation
    def get_row_y(row):
        return start_y + (end_y - start_y) * (row / (QUESTIONS_PER_COL - 1))
    
    # Draw ALL check positions (gray dots)
    for ci, col_x in enumerate(cols):
        for row in range(QUESTIONS_PER_COL):
            for opt in range(4):
                abs_x = rect_x + col_x + opt * opt_gap
                abs_y = rect_y + get_row_y(row)
                cv2.circle(img, (int(abs_x), int(abs_y)), 2, (180, 180, 180), -1)
    
    # Detect answers
    for ci, col_x in enumerate(cols):
        for row in range(QUESTIONS_PER_COL):
            q = ci * QUESTIONS_PER_COL + row + 1
            ratios = []
            coords = []
            
            for opt in range(4):
                abs_x = rect_x + col_x + opt * opt_gap
                abs_y = rect_y + get_row_y(row)
                
                ratio = get_fill_ratio(gray, abs_x, int(abs_y), bubble_r)
                ratios.append(ratio)
                coords.append((int(abs_x), int(abs_y)))
            
            filled = [i for i, r in enumerate(ratios) if r > FILL_THRESHOLD]
            
            if len(filled) == 0:
                answers[str(q)] = None
                stats["unanswered"] += 1
            elif len(filled) == 1:
                answers[str(q)] = str(filled[0] + 1)
                stats["answered"] += 1
                bx, by = coords[filled[0]]
                cv2.circle(img, (bx, by), bubble_r + 3, (0, 255, 0), 2)
            else:
                answers[str(q)] = "INVALID"
                stats["invalid"] += 1
                for idx in filled:
                    bx, by = coords[idx]
                    cv2.circle(img, (bx, by), bubble_r + 3, (0, 0, 255), 2)
    
    # Draw selection rectangle
    cv2.rectangle(img, (rect_x, rect_y), (rect_x + rect_w, rect_y + rect_h), (16, 185, 129), 2)
    
    # Draw column lines
    for col_x in cols:
        x = rect_x + col_x
        cv2.line(img, (x, rect_y), (x, rect_y + rect_h), (200, 200, 0), 1)
    
    # Draw start/end Y markers
    cv2.circle(img, (rect_x - 10, rect_y + start_y), 5, (0, 200, 0), -1)
    cv2.circle(img, (rect_x - 10, rect_y + end_y), 5, (0, 0, 200), -1)
    
    cv2.imwrite(output_path, img)
    
    return {
        "success": True,
        "data": {
            "answers": answers,
            "statistics": {**stats, "total_questions": NUM_COLS * QUESTIONS_PER_COL}
        },
        "processor": "python",
        "processorInfo": "Python + OpenCV - requires server with Python installed"
    }


def main():
    if len(sys.argv) < 4:
        print(json.dumps({"success": False, "error": "Usage: script input output settings_json"}))
        sys.exit(1)
    
    try:
        settings = json.loads(sys.argv[3])
    except Exception as e:
        print(json.dumps({"success": False, "error": f"Invalid JSON: {e}"}))
        sys.exit(1)
    
    result = process(sys.argv[1], sys.argv[2], settings)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
