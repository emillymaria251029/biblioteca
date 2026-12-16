document.addEventListener("DOMContentLoaded", function () {
    const formulario = document.getElementById("formulario");
    const codigo = document.getElementById("codigo");
    const senha = document.getElementById("senha");
    const mostrar = document.getElementById("mostrar");
    const mensagem = document.getElementById("mensagem");

    mostrar.addEventListener("change", function () {
        senha.type = mostrar.checked ? "text" : "password";
    });

    formulario.addEventListener("submit", function (evento) {
        codigo.value = codigo.value.trim().toUpperCase();
        if (codigo.value === "" || senha.value === "") {
            evento.preventDefault();
            mensagem.textContent = "Preencha o código e a senha.";
            return;
        }
        mensagem.textContent = "Verificando credenciais...";
    });
});