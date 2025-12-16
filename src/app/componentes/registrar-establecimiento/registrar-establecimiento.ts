import { Component, inject, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { Establecimiento, EstablecimientoModel } from '../../servicios/establecimiento';
import { FormControl, ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { switchMap, take } from 'rxjs/operators';

@Component({
  selector: 'app-registrar-establecimiento',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, RouterModule, FormsModule],
  templateUrl: './registrar-establecimiento.html',
  styleUrl: './registrar-establecimiento.css'
})
export class RegistrarEstablecimiento implements OnInit {
  private establecimientoService = inject(Establecimiento);
  private location = inject(Location);
  mensaje = '';
  loading = false;

  establecimientoForm = new FormGroup({
    // identificador reañadido y obligatorio
    identificador: new FormControl<string>('', Validators.required),
    nombre: new FormControl<string>('', Validators.required),
    direccion: new FormControl<string>('', Validators.required),
    capacidad: new FormControl<number | string>('', [Validators.required, Validators.pattern(/^\d+$/)])
  });

  crearEstablecimiento() {
    if (this.establecimientoForm.invalid) {
      this.mensaje = '❌ Por favor completa los campos obligatorios';
      return;
    }

    const establecimiento: Partial<EstablecimientoModel> = {
      identificador: this.establecimientoForm.get('identificador')!.value || '',
      nombre: this.establecimientoForm.get('nombre')!.value || '',
      direccion: this.establecimientoForm.get('direccion')!.value || '',
      capacidad: parseInt(this.establecimientoForm.get('capacidad')!.value as string, 10)
    };

    this.loading = true;
    console.log('Payload a enviar:', establecimiento);

    // Comprobar duplicados por nombre + dirección antes de crear
    this.establecimientoService.listarEstablecimientos().pipe(
      take(1),
      switchMap((lista) => {
        const nombreLower = (establecimiento.nombre || '').toString().toLowerCase();
        const direccionLower = (establecimiento.direccion || '').toString().toLowerCase();
        const encontrado = (lista || []).some(e => {
          return (e.nombre || '').toString().toLowerCase() === nombreLower
            && (e.direccion || '').toString().toLowerCase() === direccionLower;
        });

        if (encontrado) {
          this.mensaje = '⚠️ Establecimiento ya registrado.';
          this.loading = false;
          return of(null);
        }

        return this.establecimientoService.crearEstablecimiento(establecimiento);
      })
    ).subscribe({
      next: (res) => {
        if (res === null) return; // ya existía
        this.mensaje = '✅ Establecimiento creado correctamente';
        this.establecimientoForm.reset();
        this.loading = false;
        console.log('Establecimiento creado:', res);
        // Agregar a la lista local y seleccionarlo para permitir generar el QR inmediatamente
        try {
          const newEst: any = res;
          if (newEst && (newEst._id || newEst.identificador)) {
            // prevenir duplicados en la lista local
            const exists = this.establecimientos.some(e => e._id === newEst._id || e.identificador === newEst.identificador);
            if (!exists) this.establecimientos.unshift(newEst);
            const selectId = newEst._id ?? newEst.identificador;
            this.selectedEstId = selectId;
            this.onSelectEstablecimiento(selectId as string);
          }
        } catch (e) {
          console.warn('No se pudo auto-seleccionar el nuevo establecimiento', e);
        }
      },
      error: (err) => {
        console.error('Error al crear establecimiento:', err);
        console.log('Error body:', err?.error);
        const status = err?.status ?? 'desconocido';
        const serverMsg = err?.error?.message ?? (typeof err?.error === 'string' ? err.error : null);
        this.mensaje = `❌ Error al crear establecimiento (status: ${status})${serverMsg ? ': ' + serverMsg : ''}`;
        this.loading = false;
      }
    });
  }

  goBack() { try { this.location.back(); } catch (e) { console.warn('goBack failed', e); } }
  // Propiedades para el generador de QR (selección de establecimiento + número)
  establecimientos: EstablecimientoModel[] = [];
  selectedEstId: string | null = null;
  selectedEst: EstablecimientoModel | null = null;
  qrNumber: number | null = null; // sólo números para estacionamiento
  qrImageUrl: string | null = null;
  targetUrl: string | null = null;
  qrIdentificadores = ['Campus-Lincoyan', 'Campus-Chinchorro', 'Campus-PuntaNorte'];
  qrIdentificador: string = this.qrIdentificadores[0];

  copiarUrl() {
    if (!this.targetUrl) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(this.targetUrl);
    } else {
      const t = document.createElement('textarea');
      t.value = this.targetUrl || '';
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      document.body.removeChild(t);
    }
  }

  // Cargar lista de establecimientos disponibles para selección del QR
  ngOnInit(): void {
    try {
      this.establecimientoService.listarEstablecimientos().subscribe({
        next: (lista) => { this.establecimientos = lista || []; },
        error: (err) => { console.warn('No se pudieron cargar establecimientos', err); this.establecimientos = []; }
      });
    } catch (e) {
      console.warn('ngOnInit listarEstablecimientos failed', e);
    }
  }

  onSelectEstablecimiento(id: string | null) {
    this.selectedEstId = id;
    this.selectedEst = this.establecimientos.find(e => (e._id === id) || (e.identificador === id)) || null;
    if (this.selectedEst && this.selectedEst.identificador) {
      this.qrIdentificador = this.selectedEst.identificador;
    }
    this.qrNumber = null;
  }

  // Generar QR: usa inicial del identificador del establecimiento + número ingresado
  generarQR() {
    if (!this.selectedEst) {
      this.mensaje = '⚠️ Selecciona un establecimiento antes de generar QR.';
      return;
    }
    if (!this.qrNumber && this.qrNumber !== 0) {
      this.mensaje = '⚠️ Ingresa un número de estacionamiento válido.';
      return;
    }

    const inicial = (this.selectedEst.identificador || '').toString().trim().charAt(0).toUpperCase() || '';
    const estacionamiento = `${inicial}${this.qrNumber}`;
    const identificador = this.selectedEst.identificador || this.qrIdentificador || 'Estimado';

    const base = window.location.origin;
    const path = '/bicicleta-estudiante-crear';
    const url = `${base}${path}?estacionamiento=${encodeURIComponent(estacionamiento)}&identificador=${encodeURIComponent(identificador)}`;
    this.targetUrl = url;
    this.qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(url)}`;
    this.mensaje = '';
  }
}
