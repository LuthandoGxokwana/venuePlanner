import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import { SavedLayout } from './models';

export type LayoutSummary = Pick<SavedLayout, 'id' | 'name' | 'updatedAt'>;
export type LayoutInput = Omit<SavedLayout, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

@Injectable({ providedIn: 'root' })
export class LayoutService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/layouts`;

  list(): Promise<LayoutSummary[]> {
    return firstValueFrom(this.http.get<LayoutSummary[]>(this.baseUrl));
  }

  get(id: string): Promise<SavedLayout | null> {
    return firstValueFrom(this.http.get<SavedLayout>(`${this.baseUrl}/${id}`)).catch((err) => {
      if (err?.status === 404) return null;
      throw err;
    });
  }

  save(layout: LayoutInput): Promise<SavedLayout> {
    const { id, ...body } = layout;
    return firstValueFrom(
      id
        ? this.http.put<SavedLayout>(`${this.baseUrl}/${id}`, body)
        : this.http.post<SavedLayout>(this.baseUrl, body)
    );
  }

  async delete(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${this.baseUrl}/${id}`));
  }
}
