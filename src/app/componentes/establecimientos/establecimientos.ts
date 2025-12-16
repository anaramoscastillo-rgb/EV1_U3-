import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Establecimiento, EstablecimientoModel } from '../../servicios/establecimiento';

@Component({
  selector: 'app-establecimientos',
  imports: [CommonModule, RouterModule],
  templateUrl: './establecimientos.html',
  styleUrl: './establecimientos.css',
})
export class Establecimientos {

  private location = inject(Location);
  private establecimientoService = inject(Establecimiento);

  establecimientos: EstablecimientoModel[] = [];
  selectedEstId: string | null = null;
  selectedEst: EstablecimientoModel | null = null;
  qrNumber: number | null = null;
  qrImageUrl: string | null = null;
  targetUrl: string | null = null;

  ngOnInit(): void {
    this.establecimientoService.listarEstablecimientos().subscribe({
      next: (lista) => this.establecimientos = lista || [],
      error: (err) => { console.warn('No se pudieron cargar establecimientos', err); this.establecimientos = []; }
    });
  }

  onSelectEstablecimiento(id: string | null) {
    this.selectedEstId = id;
    this.selectedEst = this.establecimientos.find(e => (e._id === id) || (e.identificador === id)) || null;
    this.qrNumber = null;
  }

  generarQR() {
    if (!this.selectedEst) return;
    if (this.qrNumber === null || this.qrNumber === undefined) return;
    const inicial = (this.selectedEst.identificador || '').toString().trim().charAt(0).toUpperCase() || '';
    const estacionamiento = `${inicial}${this.qrNumber}`;
    const identificador = this.selectedEst.identificador || this.selectedEst._id || '';
    const base = window.location.origin;
    const path = '/bicicleta-estudiante-crear';
    const url = `${base}${path}?estacionamiento=${encodeURIComponent(estacionamiento)}&identificador=${encodeURIComponent(identificador)}`;
    this.targetUrl = url;
    this.qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(url)}`;
  }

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

  goBack(): void {
    try {
      this.location.back();
    } catch (e) {
      console.warn('goBack failed', e);
    }
  }
}
