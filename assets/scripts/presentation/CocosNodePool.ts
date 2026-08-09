export class CocosNodePool<T> {
  private readonly active: T[] = [];
  private readonly inactive: T[] = [];
  private totalCreated = 0;

  public constructor(
    private readonly factory: () => T,
    private readonly setActive: (item: T, active: boolean) => void,
    private readonly destroyItem: (item: T) => void,
  ) {}

  public get activeItems(): readonly T[] {
    return this.active;
  }

  public get createdCount(): number {
    return this.totalCreated;
  }

  public get activeCount(): number {
    return this.active.length;
  }

  public get inactiveCount(): number {
    return this.inactive.length;
  }

  public sync<TData>(items: readonly TData[], configure: (item: T, data: TData, index: number) => void): void {
    while (this.active.length > items.length) {
      const item = this.active.pop() as T;
      this.setActive(item, false);
      this.inactive.push(item);
    }
    while (this.active.length < items.length) {
      const item = this.inactive.pop() ?? this.createItem();
      this.setActive(item, true);
      this.active.push(item);
    }
    items.forEach((data, index) => configure(this.active[index], data, index));
  }

  public releaseAll(): void {
    this.sync([], () => undefined);
  }

  public destroy(): void {
    for (const item of [...this.active, ...this.inactive]) this.destroyItem(item);
    this.active.length = 0;
    this.inactive.length = 0;
  }

  private createItem(): T {
    this.totalCreated += 1;
    return this.factory();
  }
}

export function setNodeActive(node: { active: boolean }, active: boolean): void {
  node.active = active;
}
