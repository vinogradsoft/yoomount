
export default class Point {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }

    getX() {
        return this.x;
    }

    getY() {
        return this.y;
    }

    setX(x) {
        this.x = x;
    }

    setY(y) {
        this.y = y;
    }

    equals(point) {
        if (point.getX() === this.x && point.getY() === this.y) {
            return true;
        }
        return false;
    }
}