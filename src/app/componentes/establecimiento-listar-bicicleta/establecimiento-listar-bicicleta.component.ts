import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-establecimiento-listar-bicicleta',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './establecimiento-listar-bicicleta.component.html',
  styleUrls: ['./establecimiento-listar-bicicleta.component.css']
})
export class EstablecimientoListarBicicletaComponent implements OnInit {
  establecimientoId = '';
  selectedDate: string = '';
  bicicletas: any[] = [];
  establecimiento: any = null;
  estudiantes: any[] = [];
  loading = false;
  error: string = '';
  showBicicletas = false;
  today: string = new Date().toISOString().split('T')[0];
  // rango
  useRange = false;
  desde: string = '';
  hasta: string = '';

  private location = inject(Location);
  private route = inject(ActivatedRoute);

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    // Leer parámetro 'id' desde la ruta (se usará _id o identificador según lo entregue la lista)
    const paramId = this.route.snapshot.paramMap.get('id') || this.route.snapshot.paramMap.get('identificador') || '';
    if (paramId) {
      this.establecimientoId = paramId;
    }
    this.loadEstablecimientoInfo();
  }

  loadEstablecimientoInfo(): void {
    this.http.get(`https://backend-registroformulario.onrender.com/api-backend-prueba/establecimiento/${this.establecimientoId}`)
      .subscribe({
        next: (data: any) => {
          this.establecimiento = data;
          this.estudiantes = data.estudiantes || [];
        },
        error: (err) => {
          this.error = 'Error loading establishment information';
          console.error(err);
        }
      });
  }

  cargarBicicletas(): void {
    this.error = '';
    this.bicicletas = [];
    this.loading = true;

    const base = 'https://backend-registroformulario.onrender.com/api-backend-prueba/bicicleta';

    if (this.useRange) {
      if (!this.desde || !this.hasta) {
        this.error = 'Por favor completa desde y hasta.';
        this.loading = false;
        return;
      }
      // intentar endpoint por establecimiento; si no, pedir todas y filtrar localmente
      const apiUrl = `${base}/establecimiento/${this.establecimientoId}`;
      this.http.get(apiUrl).subscribe({
        next: (data: any) => {
          const items: any[] = Array.isArray(data) ? data : data.data || [];
          const desdeDate = new Date(this.desde);
          const hastaDate = new Date(this.hasta);
          // normalizar horas
          desdeDate.setHours(0,0,0,0);
          hastaDate.setHours(23,59,59,999);
          this.bicicletas = items.filter(b => {
            const d = this.parseBikeDate(b);
            return d && d >= desdeDate && d <= hastaDate;
          });
          this.loading = false;
          if (this.bicicletas.length === 0) this.error = 'No hay bicicletas en el rango seleccionado.';
        },
        error: (err) => {
          console.error('Error al obtener bicicletas por establecimiento para rango', err);
          this.loading = false;
          this.error = 'Error al cargar bicicletas por rango.';
        }
      });
      return;
    }

    if (!this.selectedDate) {
      this.error = 'Por favor selecciona una fecha';
      this.loading = false;
      return;
    }

    const formattedDate = this.formatDate(this.selectedDate);
    const apiUrl = `${base}/establecimiento/${this.establecimientoId}/fecha/${formattedDate}`;

    this.http.get(apiUrl).subscribe({
      next: (data: any) => {
        this.bicicletas = Array.isArray(data) ? data : data.data || [];
        this.loading = false;

        if (this.bicicletas.length === 0) {
          this.error = 'No hay información de bicicletas para la fecha seleccionada';
        }
      },
      error: (err) => {
        // fallback: obtener todas las bicicletas del establecimiento y filtrar localmente por fecha
        console.warn('Date endpoint failed, falling back to fetch all for establecimiento', err?.status);
        const fallbackUrl = `${base}/establecimiento/${this.establecimientoId}`;
        this.http.get(fallbackUrl).subscribe({
          next: (data2: any) => {
            const items: any[] = Array.isArray(data2) ? data2 : data2.data || [];
            const target = new Date(this.selectedDate);
            target.setHours(0,0,0,0);
            this.bicicletas = items.filter(b => {
              const d = this.parseBikeDate(b);
              if (!d) return false;
              return d.getFullYear() === target.getFullYear() && d.getMonth() === target.getMonth() && d.getDate() === target.getDate();
            });
            this.loading = false;
            if (this.bicicletas.length === 0) this.error = 'No se encontraron bicicletas para la fecha seleccionada (fallback).';
          },
          error: (e) => {
            console.error('Fallback fetch failed', e);
            this.loading = false;
            this.error = 'Error al cargar las bicicletas. Por favor intenta de nuevo.';
          }
        });
      }
    });
  }

  formatDate(dateString: string): string {
    return dateString;
  }

  parseBikeDate(b: any): Date | null {
    const candidates = [b.fechaRegistro, b.fecha, b.createdAt, b.fecha_registro, b.fechaRegistroString];
    for (const c of candidates) {
      if (!c) continue;
      const d = new Date(c);
      if (!isNaN(d.getTime())) return d;
    }
    return null;
  }
  toggleBicicletas(): void {
    this.showBicicletas = !this.showBicicletas;
  }

  goBack(): void {
    try {
      this.location.back();
    } catch (e) {
      console.warn('goBack failed', e);
    }
  }

  /** Set selectedDate to today and load bikes */
  setToday(): void {
    this.selectedDate = this.today;
    this.cargarBicicletas();
  }

  /** Set selectedDate to yesterday and load bikes */
  setYesterday(): void {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    this.selectedDate = d.toISOString().split('T')[0];
    this.cargarBicicletas();
  }
}
