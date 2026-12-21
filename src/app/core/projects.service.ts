import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { Draft, Language, Snapshot, isSnapshot } from './story';

const url = environment.projects;
const headers = { 'X-Studio-Request': '1' };
function parse(value: unknown, id: string): Snapshot {
  if (!isSnapshot(value) || value.id !== id) throw new Error('Invalid project response');
  return value;
}
@Injectable({ providedIn: 'root' })
export class ProjectsService {
  private readonly http = inject(HttpClient);
  ready() {
    return this.http.get<{ status: string }>('/health/ready').pipe(
      timeout(5000),
      map((v) => v.status === 'ready')
    );
  }
  list() {
    return this.http.get<unknown>(url).pipe(
      timeout(10000),
      map((value) => {
        if (!Array.isArray(value) || !value.every(isSnapshot)) throw new Error('Invalid projects');
        return value;
      })
    );
  }
  read(id: string) {
    return this.http.get<unknown>(url + '/' + id).pipe(
      timeout(10000),
      map((r) => parse(r, id))
    );
  }
  save(id: string, expectedVersion: number, draft: Draft) {
    return this.http.put<unknown>(url + '/' + id, { expectedVersion, draft }, { headers }).pipe(
      timeout(15000),
      map((r) => parse(r, id))
    );
  }
  export(project: Snapshot, lang: Language, frames?: Blob) {
    const base = url + '/' + project.id + '/versions/' + project.version;
    return frames
      ? this.http
          .post(base + '/preview/' + lang, frames, { headers, responseType: 'blob' })
          .pipe(timeout(125000))
      : this.http.get(base + '/subtitles/' + lang, { responseType: 'blob' }).pipe(timeout(10000));
  }
}
