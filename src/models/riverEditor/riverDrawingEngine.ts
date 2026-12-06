/**
 * src/models/riverEditor/riverDrawingEngine.ts
 * Động cơ Quản Lý Vẽ Vector & Thao Tác Đỉnh (Vertex Manipulation Engine)
 * Phân hệ: FVM River Editor Studio
 */

import type {
  RiverVertex,
  RiverFeatureProperties,
  CustomRiverFeature,
  EditorHistoryStep,
  SplineSmoothingOptions
} from '../../types/riverEditor.types';
import { SplineSmoothingService } from './splineSmoothingService';
import { DemSnappingService } from './demSnappingService';

export class RiverDrawingEngine {
  private vertices: RiverVertex[] = [];
  private properties: RiverFeatureProperties;
  private undoStack: EditorHistoryStep[] = [];
  private redoStack: EditorHistoryStep[] = [];
  private maxHistory: number = 30;

  constructor(initialProperties?: Partial<RiverFeatureProperties>) {
    this.properties = this.createDefaultProperties(initialProperties);
  }

  private static idSequence = 0;

  private static nextRiverId(base: number): number {
    RiverDrawingEngine.idSequence += 1;
    return base + ((Date.now() % 40000) + RiverDrawingEngine.idSequence);
  }

  private createDefaultProperties(props?: Partial<RiverFeatureProperties>): RiverFeatureProperties {
    return {
      hyriv_id: RiverDrawingEngine.nextRiverId(900000),
      name: 'Nhánh Sông Mới (Chưa đặt tên)',
      river_system: 'Sông Cái Nha Trang',
      basin_name: 'Lưu Vực Sông Cái Nha Trang',
      province: 'Khánh Hòa',
      strahler: 3,
      length_km: 0,
      width_m: 25.0,
      depth_m: 2.0,
      dis_av_cms: 15.0,
      dis_max_cms: 120.0,
      slope_deg: 0,
      is_custom_edited: true,
      edited_timestamp: new Date().toISOString(),
      ...props
    };
  }

  private recordStep(description: string): void {
    this.undoStack.push({
      description,
      vertices: this.vertices.map((v) => [...v]),
      properties: { ...this.properties }
    });
    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift();
    }
    this.redoStack = []; // Xóa nhánh redo mới
  }

  public getVertices(): RiverVertex[] {
    return [...this.vertices];
  }

  public getProperties(): RiverFeatureProperties {
    return { ...this.properties };
  }

  public setProperties(partial: Partial<RiverFeatureProperties>): void {
    this.recordStep('Cập nhật thuộc tính');
    this.properties = { ...this.properties, ...partial, edited_timestamp: new Date().toISOString() };
  }

  public updateMetrics(): void {
    this.properties.length_km = SplineSmoothingService.calculateTotalLengthKm(this.vertices);
    this.properties.slope_deg = SplineSmoothingService.calculateAverageSlopeDeg(
      this.vertices,
      this.properties.length_km
    );
  }

  /**
   * Thêm 1 đỉnh mới vào cuối tuyến
   */
  public addVertex(
    vertex: RiverVertex,
    autoValley: boolean = false
  ): RiverVertex {
    this.recordStep('Thêm đỉnh');
    let finalVertex = vertex;
    if (autoValley) {
      const snapped = DemSnappingService.getInstance().snapToValley(vertex[0], vertex[1], 45);
      finalVertex = snapped;
    }
    this.vertices.push(finalVertex);
    this.updateMetrics();
    return finalVertex;
  }

  /**
   * Chèn 1 đỉnh mới vào giữa đoạn (Insert Midpoint)
   */
  public insertVertexAt(index: number, vertex: RiverVertex): void {
    if (index < 0 || index > this.vertices.length) return;
    this.recordStep(`Chèn đỉnh tại vị trí #${index}`);
    this.vertices.splice(index, 0, vertex);
    this.updateMetrics();
  }

  /**
   * Cập nhật vị trí tọa độ của đỉnh (Kéo thả đỉnh)
   */
  public updateVertex(index: number, vertex: RiverVertex): void {
    if (index < 0 || index >= this.vertices.length) return;
    this.recordStep(`Di chuyển đỉnh #${index}`);
    this.vertices[index] = vertex;
    this.updateMetrics();
  }

  /**
   * Xóa 1 đỉnh khỏi tuyến
   */
  public deleteVertex(index: number): boolean {
    if (index < 0 || index >= this.vertices.length) return false;
    this.recordStep(`Xóa đỉnh #${index}`);
    this.vertices.splice(index, 1);
    this.updateMetrics();
    return true;
  }

  /**
   * Đảo ngược chiều dòng chảy (Reverse Stream Direction)
   */
  public reverseDirection(): void {
    if (this.vertices.length < 2) return;
    this.recordStep('Đảo chiều dòng chảy');
    this.vertices.reverse();
    this.updateMetrics();
  }

  /**
   * Cắt tuyến sông thành 2 nhánh tại vị trí đỉnh được chọn (Split Line)
   */
  public splitAt(index: number): { part1: CustomRiverFeature; part2: CustomRiverFeature } | null {
    if (index <= 0 || index >= this.vertices.length - 1) return null;

    const coords1 = this.vertices.slice(0, index + 1);
    const coords2 = this.vertices.slice(index);

    const len1 = SplineSmoothingService.calculateTotalLengthKm(coords1);
    const len2 = SplineSmoothingService.calculateTotalLengthKm(coords2);

    const part1: CustomRiverFeature = {
      type: 'Feature',
      properties: {
        ...this.properties,
        hyriv_id: RiverDrawingEngine.nextRiverId(910000),
        name: `${this.properties.name} (Đoạn 1)`,
        length_km: len1,
        slope_deg: SplineSmoothingService.calculateAverageSlopeDeg(coords1, len1),
        edited_timestamp: new Date().toISOString()
      },
      geometry: {
        type: 'LineString',
        coordinates: coords1
      }
    };

    const part2: CustomRiverFeature = {
      type: 'Feature',
      properties: {
        ...this.properties,
        hyriv_id: RiverDrawingEngine.nextRiverId(920000),
        name: `${this.properties.name} (Đoạn 2)`,
        length_km: len2,
        slope_deg: SplineSmoothingService.calculateAverageSlopeDeg(coords2, len2),
        edited_timestamp: new Date().toISOString()
      },
      geometry: {
        type: 'LineString',
        coordinates: coords2
      }
    };

    return { part1, part2 };
  }

  /**
   * Hoàn tác (Undo)
   */
  public undo(): boolean {
    if (this.undoStack.length === 0) return false;
    const previous = this.undoStack.pop()!;
    this.redoStack.push({
      description: 'Hiện tại trước khi Undo',
      vertices: this.vertices.map((v) => [...v]),
      properties: { ...this.properties }
    });

    this.vertices = previous.vertices;
    this.properties = previous.properties;
    return true;
  }

  /**
   * Phục hồi (Redo)
   */
  public redo(): boolean {
    if (this.redoStack.length === 0) return false;
    const next = this.redoStack.pop()!;
    this.undoStack.push({
      description: 'Hiện tại trước khi Redo',
      vertices: this.vertices.map((v) => [...v]),
      properties: { ...this.properties }
    });

    this.vertices = next.vertices;
    this.properties = next.properties;
    return true;
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /**
   * Xuất danh sách đỉnh đã làm mượt (Spline Smoothed)
   */
  public getSmoothedVertices(options?: SplineSmoothingOptions): RiverVertex[] {
    return SplineSmoothingService.smoothSpline(this.vertices, options);
  }

  /**
   * Xuất ra chuẩn GeoJSON Feature của FVM
   */
  public toGeoJsonFeature(useSpline: boolean = false): CustomRiverFeature {
    this.updateMetrics();
    const finalCoords = useSpline && this.vertices.length >= 3
      ? this.getSmoothedVertices()
      : [...this.vertices];

    return {
      type: 'Feature',
      properties: {
        ...this.properties,
        edited_timestamp: new Date().toISOString()
      },
      geometry: {
        type: 'LineString',
        coordinates: finalCoords
      }
    };
  }

  /**
   * Nạp dữ liệu từ một GeoJSON Feature sẵn có
   */
  public loadFromFeature(feature: CustomRiverFeature): void {
    this.recordStep(`Nạp tuyến sông: ${feature.properties.name}`);
    this.properties = { ...feature.properties };
    this.vertices = (feature.geometry.coordinates || []).map((coord) => [
      coord[0],
      coord[1],
      coord[2] !== undefined
        ? coord[2]
        : DemSnappingService.getInstance().sampleElevation(coord[0], coord[1])
    ]);
    this.updateMetrics();
  }

  /**
   * Đặt lại (Reset) toàn bộ tuyến về rỗng
   */
  public clear(): void {
    this.recordStep('Xóa trắng tuyến');
    this.vertices = [];
    this.properties = this.createDefaultProperties();
  }
}
