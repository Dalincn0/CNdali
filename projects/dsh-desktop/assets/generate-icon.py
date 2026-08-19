"""
Generate DeepSeek black whale icon in ICO format.
Run: python generate-icon.py
"""

from PIL import Image, ImageDraw
import os

def create_deepseek_icon(size=256):
    """Create a DeepSeek-style black whale icon."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Background circle (black)
    margin = size // 10
    draw.ellipse(
        [margin, margin, size - margin, size - margin],
        fill=(10, 10, 10, 255)
    )

    # Whale body (dark gray)
    cx, cy = size // 2, size // 2
    body_rx = size // 3
    body_ry = size // 4

    draw.ellipse(
        [cx - body_rx, cy - body_ry, cx + body_rx, cy + body_ry],
        fill=(30, 41, 59, 255)
    )

    # Whale head (lighter)
    head_rx = size // 3.5
    head_ry = size // 4.5
    draw.ellipse(
        [cx - head_rx, cy - head_ry - size//20, cx + head_rx, cy + head_ry - size//20],
        fill=(51, 65, 85, 255)
    )

    # Eyes
    eye_r = size // 25
    eye_y = cy - size // 15
    left_eye_x = cx - size // 8
    right_eye_x = cx + size // 8

    draw.ellipse(
        [left_eye_x - eye_r, eye_y - eye_r, left_eye_x + eye_r, eye_y + eye_r],
        fill=(15, 23, 42, 255)
    )
    draw.ellipse(
        [right_eye_x - eye_r, eye_y - eye_r, right_eye_x + eye_r, eye_y + eye_r],
        fill=(15, 23, 42, 255)
    )

    # Eye highlights
    highlight_r = eye_r // 2
    draw.ellipse(
        [left_eye_x - highlight_r, eye_y - highlight_r - 1, left_eye_x + highlight_r, eye_y + highlight_r - 1],
        fill=(71, 85, 105, 255)
    )
    draw.ellipse(
        [right_eye_x - highlight_r, eye_y - highlight_r - 1, right_eye_x + highlight_r, eye_y + highlight_r - 1],
        fill=(71, 85, 105, 255)
    )

    # Mouth (curved line)
    mouth_y = cy + size // 12
    mouth_width = size // 6
    draw.arc(
        [cx - mouth_width, mouth_y - size//30, cx + mouth_width, mouth_y + size//30],
        start=0, end=180,
        fill=(71, 85, 105, 255),
        width=max(2, size // 100)
    )

    # Fins (top)
    fin_y = cy - body_ry + size // 20
    draw.polygon([
        (cx - size//12, fin_y),
        (cx, fin_y - size//6),
        (cx + size//12, fin_y)
    ], fill=(30, 41, 59, 255))

    return img

def create_ico(img, output_path):
    """Save as ICO with multiple sizes."""
    sizes = [16, 32, 48, 64, 128, 256]
    images = []
    for s in sizes:
        resized = img.resize((s, s), Image.Resampling.LANCZOS)
        images.append(resized)

    # Save as ICO
    images[0].save(
        output_path,
        format='ICO',
        sizes=[(s, s) for s in sizes],
        append_images=images[1:]
    )
    print(f"Icon saved: {output_path}")

if __name__ == '__main__':
    img = create_deepseek_icon(256)

    # Save as PNG for reference
    img.save('icon.png', 'PNG')
    print("PNG saved: icon.png")

    # Save as ICO
    create_ico(img, 'icon.ico')
