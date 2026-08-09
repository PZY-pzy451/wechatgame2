import {
  BlockInputEvents,
  Color,
  Graphics,
  Label,
  LabelOutline,
  Node,
  UITransform,
} from 'cc';

export const UI_COLORS = {
  ink: new Color(235, 244, 231, 255),
  muted: new Color(174, 194, 178, 255),
  panel: new Color(18, 30, 36, 235),
  panelSoft: new Color(31, 50, 52, 225),
  outline: new Color(8, 16, 22, 255),
  blue: new Color(42, 150, 221, 255),
  blueDark: new Color(23, 79, 129, 255),
  gold: new Color(245, 197, 79, 255),
  red: new Color(225, 74, 55, 255),
  orange: new Color(241, 133, 54, 255),
  amber: new Color(235, 157, 44, 255),
  violet: new Color(171, 92, 214, 255),
  purple: new Color(132, 54, 151, 255),
  threat: new Color(187, 40, 63, 255),
  green: new Color(91, 186, 92, 255),
  soul: new Color(209, 115, 235, 255),
} as const;

export function createLayer(parent: Node, name: string, width = 1280, height = 720): Node {
  const node = new Node(name);
  parent.addChild(node);
  node.addComponent(UITransform).setContentSize(width, height);
  return node;
}

export function drawPanel(
  node: Node,
  width: number,
  height: number,
  fill: Color,
  radius = 16,
  outline = UI_COLORS.outline,
  lineWidth = 3,
): Graphics {
  const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
  graphics.clear();
  graphics.fillColor = fill;
  graphics.roundRect(-width / 2, -height / 2, width, height, radius);
  graphics.fill();
  graphics.lineWidth = lineWidth;
  graphics.strokeColor = outline;
  graphics.roundRect(-width / 2, -height / 2, width, height, radius);
  graphics.stroke();
  return graphics;
}

export function addText(
  parent: Node,
  name: string,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSize: number,
  color = UI_COLORS.ink,
  outlineWidth = 2,
): Label {
  const node = new Node(name);
  node.setPosition(x, y);
  parent.addChild(node);
  node.addComponent(UITransform).setContentSize(width, height);
  const label = node.addComponent(Label);
  label.string = text;
  label.fontSize = fontSize;
  label.lineHeight = Math.round(fontSize * 1.22);
  label.color = color;
  label.horizontalAlign = Label.HorizontalAlign.CENTER;
  label.verticalAlign = Label.VerticalAlign.CENTER;
  label.overflow = Label.Overflow.SHRINK;
  if (outlineWidth > 0) {
    const outline = node.addComponent(LabelOutline);
    outline.color = UI_COLORS.outline;
    outline.width = outlineWidth;
  }
  return label;
}

export function drawMaterialIcon(
  graphics: Graphics,
  x: number,
  y: number,
  size: number,
  fill = UI_COLORS.green,
): void {
  const notch = size * 0.38;
  graphics.fillColor = fill;
  graphics.moveTo(x - size + notch, y + size);
  graphics.lineTo(x + size, y + size);
  graphics.lineTo(x + size, y - size + notch);
  graphics.lineTo(x + size - notch, y - size);
  graphics.lineTo(x - size, y - size);
  graphics.lineTo(x - size, y + size - notch);
  graphics.close();
  graphics.fill();
  graphics.strokeColor = UI_COLORS.outline;
  graphics.lineWidth = 2;
  graphics.moveTo(x - size + notch, y + size);
  graphics.lineTo(x + size, y + size);
  graphics.lineTo(x + size, y - size + notch);
  graphics.lineTo(x + size - notch, y - size);
  graphics.lineTo(x - size, y - size);
  graphics.lineTo(x - size, y + size - notch);
  graphics.close();
  graphics.stroke();
}

export function drawSoulIcon(
  graphics: Graphics,
  x: number,
  y: number,
  size: number,
  fill = UI_COLORS.soul,
): void {
  graphics.fillColor = fill;
  graphics.moveTo(x, y + size * 1.2);
  graphics.lineTo(x + size, y);
  graphics.lineTo(x, y - size * 1.2);
  graphics.lineTo(x - size, y);
  graphics.close();
  graphics.fill();
  graphics.strokeColor = UI_COLORS.outline;
  graphics.lineWidth = 2;
  graphics.moveTo(x, y + size * 1.2);
  graphics.lineTo(x + size, y);
  graphics.lineTo(x, y - size * 1.2);
  graphics.lineTo(x - size, y);
  graphics.close();
  graphics.stroke();
}

export function createButton(
  parent: Node,
  name: string,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  onActivate: () => void,
  fill = UI_COLORS.blueDark,
): Node {
  const node = new Node(name);
  node.setPosition(x, y);
  parent.addChild(node);
  node.addComponent(UITransform).setContentSize(Math.max(48, width), Math.max(48, height));
  node.addComponent(BlockInputEvents);
  drawPanel(node, width, height, fill, 14, UI_COLORS.gold, 3);
  addText(node, `${name}:Label`, text, 0, 0, width - 20, height - 12, 20, UI_COLORS.ink);
  node.on(Node.EventType.TOUCH_END, onActivate);
  node.on(Node.EventType.MOUSE_UP, onActivate);
  return node;
}
